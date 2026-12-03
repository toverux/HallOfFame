using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Colossal.UI.Binding;
using Game;
using Game.SceneFlow;
using Game.UI;
using Game.UI.InGame;
using Game.UI.Localization;
using Game.UI.Menu;
using HallOfFame.Domain;
using HallOfFame.Services;
using HallOfFame.Systems.Capture;
using HallOfFame.Utils;
using HallOfFame.Utils.Writers;
using UnityEngine;

namespace HallOfFame.Systems;

/// <summary>
/// The Creator Dashboard's thin binding shell over <see cref="DashboardService"/>:
/// it registers the bindings, forwards the UI's triggers to the service,
/// reads the playset for the edit form's picker,
/// and implements <see cref="IDashboardPresentationSink"/>, the delete confirmation and the
/// handover to the slideshow included.
/// C# owns whether the panel is open, so every entry point opens it the same way, the options
/// page's button included.
/// </summary>
internal sealed partial class DashboardUISystem : UISystemBase, IDashboardPresentationSink {
  private const string BindingGroup = "hallOfFame.dashboard";

  /// <summary>
  /// The game's screenshots folder, normalized for the tooltip that shows it.
  /// </summary>
  private static readonly string DownloadDirectory = Path.GetFullPath(Mod.GameScreenshotsPath);

  private DashboardService service = null!;

  private SlideshowUISystem slideshowUISystem = null!;

  /// <summary>
  /// The game's UI sounds, the ones its audio binding plays for the UI, for the deletion's.
  /// </summary>
  private UISoundCollection? soundCollection;

  private ValueBinding<DashboardState> stateBinding = null!;

  private ValueBinding<DashboardDetailState> detailBinding = null!;

  private ValueBinding<Colossal.PSI.Common.Mod[]> assetModsBinding = null!;

  private ValueBinding<bool> isDownloadingBinding = null!;

  #if DEBUG
  /// <summary>
  /// Debug/development reading of whether a download is on its way.
  /// </summary>
  internal bool DebugIsDownloading => this.isDownloadingBinding.value;
  #endif

  protected override void OnCreate() {
    base.OnCreate();

    try {
      // Bindings are updated when the service publishes, never polled.
      this.Enabled = false;

      this.service = new DashboardService(Mod.Api, Mod.Log, this);

      this.slideshowUISystem = this.World.GetOrCreateSystemManaged<SlideshowUISystem>();

      this.soundCollection = Resources.Load<UISoundCollection>("Audio/UI Sounds");

      this.stateBinding = new ValueBinding<DashboardState>(
        DashboardUISystem.BindingGroup,
        "state",
        new DashboardState.Closed(),
        new DashboardStateValueWriter()
      );

      this.AddBinding(this.stateBinding);

      this.detailBinding = new ValueBinding<DashboardDetailState>(
        DashboardUISystem.BindingGroup,
        "detail",
        new DashboardDetailState.Closed(),
        new DashboardDetailStateValueWriter()
      );

      this.AddBinding(this.detailBinding);

      this.assetModsBinding = new ValueBinding<Colossal.PSI.Common.Mod[]>(
        DashboardUISystem.BindingGroup,
        "assetMods",
        [],
        new ListWriter<Colossal.PSI.Common.Mod>(new AssetModValueWriter())
      );

      this.AddBinding(this.assetModsBinding);

      this.isDownloadingBinding = new ValueBinding<bool>(
        DashboardUISystem.BindingGroup,
        "isDownloading",
        false
      );

      this.AddBinding(this.isDownloadingBinding);

      // Where a download goes, for the action's tooltip; fixed for the game session.
      this.AddBinding(
        new ValueBinding<string>(
          DashboardUISystem.BindingGroup,
          "downloadDirectory",
          DashboardUISystem.DownloadDirectory
        )
      );

      // Fire-and-forget edges: the service entry points are designed never to throw.
      // The more-actions menu opens it in the main menu, the mod menu button everywhere else.
      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "open",
          () => this.Open(GameManager.instance.gameMode is GameMode.MainMenu ? "menu" : "mod_menu")
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "close",
          this.service.Close
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "confirmClose",
          () => { _ = this.service.ConfirmClose(); }
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "refresh",
          () => { _ = this.service.Refresh(); }
        )
      );

      this.AddBinding(
        new TriggerBinding<string>(
          DashboardUISystem.BindingGroup,
          "openDetail",
          screenshotId => { _ = this.service.OpenDetail(screenshotId); }
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "closeDetail",
          this.service.CloseDetail
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "confirmCloseDetail",
          () => { _ = this.service.ConfirmCloseDetail(); }
        )
      );

      this.AddBinding(
        new TriggerBinding<ScreenshotUpdate>(
          DashboardUISystem.BindingGroup,
          "update",
          this.SaveEdit
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "delete",
          this.DeleteScreenshot
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "showInSlideshow",
          this.service.ShowInSlideshow
        )
      );

      this.AddBinding(
        new TriggerBinding(
          DashboardUISystem.BindingGroup,
          "download",
          this.DownloadScreenshot
        )
      );
    }
    catch (Exception ex) {
      Mod.Log.ErrorFatal(ex);
    }
  }

  /// <summary>
  /// Opens the dashboard from the mod's options page, leaving the options for the screen the
  /// dashboard renders on: the main menu's own, or the game's view, the pause menu closing too.
  /// </summary>
  internal void OpenFromOptions() {
    switch (GameManager.instance.gameMode) {
      case GameMode.MainMenu:
        this.World.GetOrCreateSystemManaged<MenuUISystem>().activeScreen =
          MenuUISystem.MenuScreen.Menu;

        break;

      case GameMode.Game:
        this.World.GetOrCreateSystemManaged<GameScreenUISystem>()
          .SetScreen(GameScreenUISystem.GameScreen.Main);

        break;

      default: return;
    }

    this.Open("options");
  }

  /// <summary>
  /// Opens the dashboard on a screenshot's detail view, the upload panel's shortcut.
  /// </summary>
  internal void OpenOnScreenshot(string screenshotId) {
    DashboardUISystem.TrackOpened("upload_panel");

    _ = this.service.OpenOnScreenshot(screenshotId);
    _ = this.PublishAssetMods();
  }

  void IDashboardPresentationSink.Publish(DashboardState state) => this.stateBinding.Update(state);

  void IDashboardPresentationSink.PublishDetail(DashboardDetailState detail) =>
    this.detailBinding.Update(detail);

  void IDashboardPresentationSink.ShowError(LocalizedString message) =>
    ErrorMessageDialog.Show(message);

  async Task<bool> IDashboardPresentationSink.ConfirmDelete(Screenshot screenshot) {
    var dialog = new ConfirmationDialog(
      LocalizedString.Id(
        "HallOfFame.Systems.DashboardUI.CONFIRM_DELETE_DIALOG[Title]",
        ("CITY_NAME", LocalizedString.Value(screenshot.CityName))
      ),
      LocalizedString.Id("HallOfFame.Systems.DashboardUI.CONFIRM_DELETE_DIALOG[Message]"),
      LocalizedString.Id("HallOfFame.Systems.DashboardUI.CONFIRM_DELETE_DIALOG[ConfirmAction]"),
      LocalizedString.IdWithFallback("Common.ACTION[Cancel]", "Cancel")
    );

    return await DashboardUISystem.Confirm(dialog);
  }

  async Task<bool> IDashboardPresentationSink.ConfirmDiscardEdits(Screenshot screenshot) {
    var dialog = new ConfirmationDialog(
      LocalizedString.Id(
        "HallOfFame.Systems.DashboardUI.CONFIRM_DISCARD_DIALOG[Title]",
        ("CITY_NAME", LocalizedString.Value(screenshot.CityName))
      ),
      LocalizedString.Id("HallOfFame.Systems.DashboardUI.CONFIRM_DISCARD_DIALOG[Message]"),
      LocalizedString.Id("HallOfFame.Systems.DashboardUI.CONFIRM_DISCARD_DIALOG[ConfirmAction]"),
      LocalizedString.Id("HallOfFame.Systems.DashboardUI.CONFIRM_DISCARD_DIALOG[CancelAction]")
    );

    return await DashboardUISystem.Confirm(dialog);
  }

  void IDashboardPresentationSink.PlayDeletedSound() {
    // A plain comparison, not `?.`: a Unity object answers null through its own operator.
    #pragma warning disable IDE0031
    if (this.soundCollection != null) {
      this.soundCollection.PlaySound("bulldoze-end");
    }
    #pragma warning restore IDE0031
  }

  void IDashboardPresentationSink.ShowInSlideshow(Screenshot screenshot) =>
    this.slideshowUISystem.ShowScreenshot(screenshot);

  void IDashboardPresentationSink.SetDownloading(bool isDownloading) =>
    this.isDownloadingBinding.Update(isDownloading);

  #if DEBUG
  /// <summary>
  /// Debug/development method to download the screenshot the detail view holds, as its menu action
  /// does.
  /// </summary>
  internal void DebugDownload() => this.DownloadScreenshot();
  #endif

  /// <summary>
  /// Shows a confirmation dialog, resolving to whether the player chose its confirm action.
  /// </summary>
  private static async Task<bool> Confirm(ConfirmationDialog dialog) {
    var choice = await GameManager.instance.userInterface.appBindings
      .ShowConfirmationDialogAndWait(dialog);

    return choice is 0;
  }

  /// <summary>
  /// Tracks an opening of the dashboard with where it was opened from, the entry points being split
  /// between the UI's trigger and the C# callers.
  /// </summary>
  private static void TrackOpened(string from) =>
    Mod.UsageTracker.Track(
      "dashboard_opened",
      new Dictionary<string, object> {
        ["from"] = from
      }
    );

  private void Open(string from) {
    DashboardUISystem.TrackOpened(from);

    _ = this.service.Open();
    _ = this.PublishAssetMods();
  }

  /// <summary>
  /// Saves an edit, tracked once the server took it.
  /// The service never throws, so neither does this trigger handler.
  /// </summary>
  private async void SaveEdit(ScreenshotUpdate update) {
    if (await this.service.Update(update)) {
      Mod.UsageTracker.Track("dashboard_screenshot_edited");
    }
  }

  /// <summary>
  /// Deletes the screenshot the detail view holds, tracked once it is gone, not on a refused
  /// confirmation.
  /// The service never throws, so neither does this trigger handler.
  /// </summary>
  private async void DeleteScreenshot() {
    if (await this.service.Delete()) {
      Mod.UsageTracker.Track("dashboard_screenshot_deleted");
    }
  }

  /// <summary>
  /// Downloads the screenshot the detail view holds into the game's screenshots folder, where the
  /// player's captures' local copies go, tracked once the file is written.
  /// The service never throws, so neither does this trigger handler.
  /// </summary>
  private async void DownloadScreenshot() {
    if (await this.service.Download(DashboardUISystem.DownloadDirectory)) {
      Mod.UsageTracker.Track("dashboard_screenshot_downloaded");
    }
  }

  /// <summary>
  /// Publishes the active playset's asset mods, the ones the edit form can showcase, in the
  /// upload panel's shape.
  /// They are read afresh on each open: the capture system's own list is read once per game
  /// session, and the playset changes in between.
  /// Empty when the playset cannot be read.
  /// Designed never to throw, so the open trigger can fire-and-forget it.
  /// </summary>
  private async Task PublishAssetMods() {
    Colossal.PSI.Common.Mod[] assetMods = [];

    try {
      var mods = await CitySnapshotProvider.ReadActiveMods();

      if (mods is not null) {
        assetMods = CitySnapshotProvider.SelectAssetMods(mods);
      }
    }
    catch (Exception ex) {
      Mod.Log.ErrorRecoverable(ex);
    }

    this.assetModsBinding.Update(assetMods);
  }
}
