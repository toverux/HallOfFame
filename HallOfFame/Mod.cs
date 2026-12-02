using System;
using System.IO;
using Colossal.Core;
using Colossal.IO.AssetDatabase;
using Colossal.Logging;
using Colossal.PSI.Environment;
using Colossal.UI;
using Game;
using Game.Modding;
using HallOfFame.Http;
using HallOfFame.Logging;
using HallOfFame.Reflection;
using HallOfFame.Services;
using HallOfFame.Systems;
using HallOfFame.Systems.Capture;
using HallOfFame.Utils;
using JetBrains.Annotations;
using UnityEngine;
using Version = Game.Version;
#if DEBUG
#endif

namespace HallOfFame;

[UsedImplicitly]
public sealed class Mod : IMod {
  // Backing fields rather than `field`: jb cleanupcode rewrites `field` in a static property into
  // `Mod.field`, which does not compile.
  #pragma warning disable IDE0032
  private static IHallOfFameApi? apiValue;

  private static CreatorIdentity? creatorIdentityValue;

  private static ErrorReporter? errorReporterValue;

  private static UsageTracker? usageTrackerValue;
  #pragma warning restore IDE0032

  // Mutable, as OnLoad sets both, not a constructor.
  private static Mod? instanceValue;

  private Settings? settingsValue;

  /// <summary>
  /// A little more than a singleton, it is set only when the mod has successfully finished its
  /// <see cref="OnLoad"/>.
  /// </summary>
  /// <exception cref="NullReferenceException">
  /// If the mod has not been loaded yet.
  /// </exception>
  // ReSharper disable once UnusedMember.Global
  public static Mod Instance =>
    Mod.instanceValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  /// <exception cref="NullReferenceException">
  /// If the mod settings have not been loaded yet.
  /// </exception>
  public static Settings Settings =>
    Mod.instanceValue?.settingsValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  /// <summary>
  /// Seam over the Hall of Fame server API, consumed by the framework layer (systems,
  /// <see cref="Settings"/>) directly, and passed by them to plain <c>Services/</c> classes through
  /// their constructor.
  /// Built in <see cref="OnLoad"/>; there is no setter, tests inject a fake into the plain class
  /// under test instead.
  /// </summary>
  /// <exception cref="NullReferenceException"> If the mod has not been loaded yet.
  /// </exception>
  internal static IHallOfFameApi Api =>
    Mod.apiValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  /// <summary>
  /// The creator identity module: owns the Creator ID bootstrap, the login sync, and the assembly
  /// of the per-request authorization credential the HTTP layer reads at call time.
  /// Built and wired in <see cref="OnLoad"/>; there is no setter, tests construct the module with
  /// fakes instead.
  /// </summary>
  /// <exception cref="NullReferenceException">If the mod has not been loaded yet.</exception>
  internal static CreatorIdentity CreatorIdentity =>
    Mod.creatorIdentityValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  /// <summary>
  /// The usage tracker, queuing the usage events of this launch and holding its session, whose ID
  /// the HTTP layer reads at call time for the session header.
  /// Built in <see cref="OnLoad"/>; there is no setter, tests construct the tracker with fakes
  /// instead.
  /// </summary>
  /// <exception cref="NullReferenceException">If the mod has not been loaded yet.</exception>
  internal static UsageTracker UsageTracker =>
    Mod.usageTrackerValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  /// <summary>
  /// The error reporter, which the log's error calls, the game's log, and the UI hand their errors
  /// to.
  /// Built in <see cref="OnLoad"/> once the settings are loaded and the creator identity exists: an
  /// error raised before cannot know the player's consent nor authenticate its request, and is not
  /// reported.
  /// </summary>
  /// <exception cref="NullReferenceException">If the mod has not been loaded yet.</exception>
  internal static ErrorReporter ErrorReporter =>
    Mod.errorReporterValue ??
    throw new NullReferenceException($"Mod {nameof(Mod.OnLoad)}() was not called yet.");

  internal static string GameScreenshotsPath { get; } =
    Path.Combine(EnvPath.kUserDataPath, "Screenshots");

  internal static string ModSettingsPath { get; } =
    Path.Combine(EnvPath.kUserDataPath, "ModsSettings", nameof(HallOfFame));

  internal static string ModDataPath { get; } =
    Path.Combine(EnvPath.kUserDataPath, "ModsData", nameof(HallOfFame));

  internal static IModLog Log { get; } = new ModLog(
    LogManager.GetLogger(nameof(HallOfFame))
      .SetShowsErrorsInUI(true)
      .SetEffectiveness(Level.All),
    static key => key.Translate(),
    static (exception, severity) => Mod.errorReporterValue?.ReportException(exception, severity)
  );

  public void OnLoad(UpdateSystem updateSystem) {
    // While the game quits, a playset change that adds a code mod loads every mod again once the
    // world is destroyed and the other mods disposed: there is nothing left to load into.
    if (updateSystem.World is null) {
      return;
    }

    try {
      // Build the API seam consumed by the framework layer; it must exist before any system or the
      // settings login can use it.
      Mod.apiValue = new HttpQueries();

      // Create directories for settings and data.
      Mod.CreateDirectories();

      // Migration from previous versions.
      // Does not error if the file does not exist.
      File.Delete(Path.Combine(Mod.ModSettingsPath, "CreatorID.txt"));

      // Create the settings first: the locales derive strings from them.
      this.settingsValue = new Settings(this);
      var defaultSettings = this.settingsValue.Clone();

      // Set up locales.
      LocaleLoader.Setup(this.settingsValue);

      #if DEBUG
      // In debug mode, eagerly check reflection hacks are working, once locales are loaded so a
      // failure reports translated text.
      DialogCallbackAccessor.Init();
      ErrorDialogManagerAccessor.Init();
      PdxSdkPlatformProxy.Init();
      ScreenUtilityProxy.Init();
      VolumetricFogBuffersAccessor.Init();
      #endif

      // Register settings UI and load settings.
      this.settingsValue.RegisterInOptionsUI();
      this.settingsValue.RegisterKeyBindings();

      AssetDatabase.global.LoadSettings(
        nameof(HallOfFame),
        this.settingsValue,
        defaultSettings
      );

      // The settings file can hold an explicit null over a string the defaults always set, and the
      // game's loader applies it verbatim, which breaks the whole options page.
      // Repairing the in-memory instance is enough, as the game dumps ModSetting properties to file
      // on close, so no ApplyAndSave() here. Keep it that way: a save placed after the
      // onSettingsApplied subscription below fires it, cancelling the creator sync it starts.
      this.settingsValue.RestoreNullStrings(defaultSettings);

      // Same as above, in memory only.
      this.settingsValue.MoveScreenshotDetailsKeyOffD();

      // Set singleton instance only when OnLoad is likely to complete.
      Mod.instanceValue = this;

      var session = new UsageSession(
        // One session per launch, for the whole life of the process: the game is usually killed
        // rather than closed, so a session ends with the last row that carries its ID.
        Guid.NewGuid().ToString(),
        typeof(Mod).Assembly.GetName().Version.ToString(3),
        Version.current.shortVersion,
        #if DEBUG
        IsDebug: true
        #else
        IsDebug: false
        #endif
      );

      // Built before the creator identity starts: its startup sync is the first request the session
      // header goes on.
      Mod.usageTrackerValue = new UsageTracker(Mod.Api, Mod.Log, this.settingsValue, session);

      // Build the creator identity module and publish it as a singleton before starting it: its
      // startup sync issues the first authorized request, whose credential is assembled through
      // Mod.CreatorIdentity.
      var identity = new CreatorIdentity(
        Mod.Api,
        Mod.Log,
        this.settingsValue,
        SystemInfo.deviceUniqueIdentifier,
        new ParadoxConnection()
      );

      Mod.creatorIdentityValue = identity;

      // Before the identity starts, so that a failure of its startup sync is reported.
      Mod.StartErrorReporter(session, this.settingsValue);

      identity.Start();

      // Re-sync when settings are applied: a Creator Name edit syncs the name and shows the result,
      // any other change pushes the updated info silently.
      this.settingsValue.onSettingsApplied += _ => identity.OnSettingsApplied();

      // Adds "coui://halloffame/" host location for serving images.
      UIManager.defaultUISystem.AddHostLocation(
        "halloffame",
        Mod.ModDataPath,

        // True by default, but it makes the whole UI reload when an image changes with
        // --uiDeveloperMode.
        // But we don't desire that for this host, whether in dev mode or not.
        false
      );

      // Initialize subsystems.
      updateSystem.UpdateAt<StatsNotificationSystem>(SystemUpdatePhase.MainLoop);
      updateSystem.UpdateAt<CommonUISystem>(SystemUpdatePhase.UIUpdate);
      updateSystem.UpdateAt<SlideshowUISystem>(SystemUpdatePhase.UIUpdate);
      updateSystem.UpdateAt<CaptureUISystem>(SystemUpdatePhase.UIUpdate);
      updateSystem.UpdateAt<DashboardUISystem>(SystemUpdatePhase.UIUpdate);
      updateSystem.UpdateAt<MenuTourUISystem>(SystemUpdatePhase.UIUpdate);

      Mod.Log.Verbose($"{nameof(Mod)}: {nameof(this.OnLoad)} complete.");
    }
    catch (Exception ex) {
      Mod.Log.ErrorFatal(ex);
    }
  }

  public void OnDispose() {
    // Nothing particular to do here.
    // There is no need to clean up things like localization, event listeners, etc., as you can't
    // just unload and reload a mod, disposing only happens when quitting the game, so here we only
    // need to clean up things that are observable after the process exited.
  }

  #if DEBUG
  /// <summary>
  /// Debug entry point: turns the error reporter on for the rest of the session, as Debug builds
  /// send nothing by default, and reports a test exception through the log, the path every error
  /// call takes.
  /// Its stack is the same at each call, so a session sends it once.
  /// </summary>
  internal static void SendTestErrorReport() {
    Mod.ErrorReporter.IsEnabled = true;

    try {
      throw new InvalidOperationException(
        "Test error report, sent from the Debug entry point; delete it."
      );
    }
    catch (Exception ex) {
      Mod.Log.ErrorSilent(ex);
    }
  }
  #endif

  /// <summary>
  /// Builds the error reporter, and hands it what the game's log sees: an exception a system's
  /// update or a trigger throws reaches <see cref="UnityLogger.OnErrorOrHigher"/>, one an
  /// <c>async void</c> method throws reaches <see cref="UnityLogger.OnException"/>.
  /// </summary>
  private static void StartErrorReporter(UsageSession session, Settings settings) {
    var reporter = new ErrorReporter(
      Mod.Api,
      settings,
      ErrorContextReader.Read(session),
      // Run by the game manager's update, which no mod system can keep from running.
      static action => MainThreadDispatcher.RegisterUpdater(action)
    ) {
      ProfilePath = ErrorContextReader.ReadProfilePath(),
      IsEnabled = !session.IsDebug
    };

    Mod.errorReporterValue = reporter;

    UnityLogger.OnErrorOrHigher += (log, _, _, exception, _) =>
      reporter.ReportEscaped(log?.name, exception);

    UnityLogger.OnException += (exception, _) => reporter.ReportEscaped(null, exception);
  }

  private static void CreateDirectories() {
    // No need to check if they exist, CreateDirectory does it for us.
    Directory.CreateDirectory(Mod.GameScreenshotsPath);
    Directory.CreateDirectory(Mod.ModSettingsPath);
    Directory.CreateDirectory(Mod.ModDataPath);
  }
}
