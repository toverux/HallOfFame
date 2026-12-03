using Game.UI.Localization;
using HallOfFame.Domain;

namespace HallOfFame.Services;

/// <summary>
/// Where the Creator Dashboard's detail view stands, as the UI shows it:
/// closed while the grid shows, else the screenshot it opened on, fetched in full,
/// one record per status, each carrying the payload it alone holds.
/// Held apart from <see cref="DashboardState"/>, so opening a card never rewrites the collection.
/// </summary>
internal closed record DashboardDetailState {
  internal sealed record Closed : DashboardDetailState;

  /// <summary>
  /// The screenshot the detail view opened on is being fetched in full.
  /// </summary>
  internal sealed record Loading(string ScreenshotId) : DashboardDetailState;

  /// <summary>
  /// The full screenshot with its showcased mod, and whether an edit
  /// (<paramref name="IsSaving"/>) or its deletion (<paramref name="IsDeleting"/>) is on its way
  /// to the server.
  /// </summary>
  internal sealed record Loaded(
    Screenshot Screenshot,
    bool IsSaving = false,
    bool IsDeleting = false
  ) : DashboardDetailState;

  /// <summary>
  /// The fetch of the screenshot the detail view opened on failed, <paramref name="Error"/> saying
  /// why.
  /// </summary>
  internal sealed record Failed(string ScreenshotId, LocalizedString Error) : DashboardDetailState;
}
