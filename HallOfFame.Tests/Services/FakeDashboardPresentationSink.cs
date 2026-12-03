using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Game.UI.Localization;
using HallOfFame.Domain;
using HallOfFame.Services;
using Xunit;

namespace HallOfFame.Tests.Services;

/// <summary>
/// Handwritten <see cref="IDashboardPresentationSink"/> test double recording every push,
/// in one ordered log so a test can assert what was published before what.
/// </summary>
internal sealed class FakeDashboardPresentationSink : IDashboardPresentationSink {
  /// <summary>
  /// Every push of a state in order, by its status's name,
  /// a loaded one followed by its screenshots' IDs (ex. "Loaded:a,b"),
  /// and a detail's prefixed and followed by its screenshot's ID (ex. "Detail:Loading:a"),
  /// "Saving" or "Deleting" while a mutation is on its way (ex. "Detail:Saving:a").
  /// </summary>
  internal List<string> Log { get; } = [];

  internal DashboardState LastState { get; private set; } = new DashboardState.Closed();

  internal DashboardDetailState LastDetail { get; private set; } =
    new DashboardDetailState.Closed();

  /// <summary>
  /// The last state pushed, which the test expects loaded.
  /// </summary>
  internal DashboardState.Loaded LastLoaded => Assert.IsType<DashboardState.Loaded>(this.LastState);

  /// <summary>
  /// The last detail pushed, which the test expects loaded.
  /// </summary>
  internal DashboardDetailState.Loaded LastLoadedDetail =>
    Assert.IsType<DashboardDetailState.Loaded>(this.LastDetail);

  internal List<LocalizedString> Errors { get; } = [];

  /// <summary>
  /// Answers the delete confirmation, declining when unwired.
  /// </summary>
  internal Func<Screenshot, Task<bool>>? ConfirmDeleteImpl { get; init; }

  /// <summary>
  /// Answers the confirmation to drop the edit form's edits, declining when unwired.
  /// </summary>
  internal Func<Screenshot, Task<bool>>? ConfirmDiscardEditsImpl { get; init; }

  internal List<Screenshot> ShownInSlideshow { get; } = [];

  internal int DeletedSoundCount { get; private set; }

  /// <summary>
  /// Every push of the downloading indicator, in order.
  /// </summary>
  internal List<bool> DownloadingLog { get; } = [];

  public void Publish(DashboardState state) {
    this.LastState = state;

    this.Log.Add(
      state switch {
        DashboardState.Closed => "Closed",
        DashboardState.Loading => "Loading",
        DashboardState.Loaded loaded =>
          $"Loaded:{string.Join(",", loaded.Screenshots.Select(static item => item.Id))}",
        DashboardState.Failed => "Error"
      }
    );
  }

  public void PublishDetail(DashboardDetailState detail) {
    this.LastDetail = detail;

    this.Log.Add(
      detail switch {
        DashboardDetailState.Closed => "Detail:Closed",
        DashboardDetailState.Loading(var id) => $"Detail:Loading:{id}",
        DashboardDetailState.Loaded { IsSaving: true, Screenshot.Id: var id } =>
          $"Detail:Saving:{id}",
        DashboardDetailState.Loaded { IsDeleting: true, Screenshot.Id: var id } =>
          $"Detail:Deleting:{id}",
        DashboardDetailState.Loaded { Screenshot.Id: var id } => $"Detail:Loaded:{id}",
        DashboardDetailState.Failed(var id, _) => $"Detail:Error:{id}"
      }
    );
  }

  public void ShowError(LocalizedString message) => this.Errors.Add(message);

  public Task<bool> ConfirmDelete(Screenshot screenshot) =>
    this.ConfirmDeleteImpl?.Invoke(screenshot) ?? Task.FromResult(false);

  public Task<bool> ConfirmDiscardEdits(Screenshot screenshot) =>
    this.ConfirmDiscardEditsImpl?.Invoke(screenshot) ?? Task.FromResult(false);

  public void PlayDeletedSound() => this.DeletedSoundCount++;

  public void ShowInSlideshow(Screenshot screenshot) => this.ShownInSlideshow.Add(screenshot);

  public void SetDownloading(bool isDownloading) => this.DownloadingLog.Add(isDownloading);
}
