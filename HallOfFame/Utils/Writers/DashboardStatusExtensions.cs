using HallOfFame.Services;

namespace HallOfFame.Utils.Writers;

/// <summary>
/// The status names of the UI's binding types, which every dashboard writer sends.
/// </summary>
internal static class DashboardStatusExtensions {
  extension(DashboardState state) {
    internal string WireStatus =>
      state switch {
        DashboardState.Closed => "closed",
        DashboardState.Loading => "loading",
        DashboardState.Loaded => "loaded",
        DashboardState.Failed => "error"
      };
  }

  extension(DashboardDetailState detail) {
    internal string WireStatus =>
      detail switch {
        DashboardDetailState.Closed => "closed",
        DashboardDetailState.Loading => "loading",
        DashboardDetailState.Loaded => "loaded",
        DashboardDetailState.Failed => "error"
      };
  }
}
