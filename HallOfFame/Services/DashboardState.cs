using System.Collections.Generic;
using Game.UI.Localization;
using HallOfFame.Domain;

namespace HallOfFame.Services;

/// <summary>
/// Where the Creator Dashboard stands, as the UI shows it: one record per status, each carrying the
/// payload it alone holds, so the UI never meets a collection without its stats or an error without
/// its message.
/// </summary>
internal closed record DashboardState {
  internal sealed record Closed : DashboardState;

  internal sealed record Loading : DashboardState;

  /// <summary>
  /// The creator's whole collection in the server's order, with their totals and ranking
  /// thresholds.
  /// </summary>
  internal sealed record Loaded(
    IReadOnlyList<DashboardScreenshot> Screenshots,
    CreatorStats Stats
  ) : DashboardState;

  /// <summary>
  /// The last load failed, <paramref name="Error"/> saying why.
  /// </summary>
  internal sealed record Failed(LocalizedString Error) : DashboardState;
}
