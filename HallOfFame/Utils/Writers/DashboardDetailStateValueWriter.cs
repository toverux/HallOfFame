using Colossal.UI.Binding;
using HallOfFame.Services;

namespace HallOfFame.Utils.Writers;

/// <summary>
/// Outbound C# to cohtml UI-binding writer for <see cref="DashboardDetailState"/>:
/// the status, the screenshot it opened on, and only the payload that status carries,
/// the UI's type being a union keyed on the status.
/// </summary>
internal sealed class DashboardDetailStateValueWriter : IWriter<DashboardDetailState> {
  private static readonly ScreenshotValueWriter screenshotWriter = new();

  public void Write(IJsonWriter writer, DashboardDetailState value) {
    var loaded = value as DashboardDetailState.Loaded;
    var failed = value as DashboardDetailState.Failed;

    var screenshotId = value switch {
      DashboardDetailState.Closed => null,
      DashboardDetailState.Loading(var id) => id,
      DashboardDetailState.Loaded(var screenshot, _, _) => screenshot.Id,
      DashboardDetailState.Failed(var id, _) => id
    };

    // The payload a status adds is in the type name, as in DashboardStateValueWriter.
    writer.TypeBegin(
      $"{typeof(DashboardDetailState).FullName}" +
      $"?Id={screenshotId is not null}" +
      $"&Screenshot={loaded is not null}" +
      $"&Error={failed is not null}"
    );

    writer.PropertyName("status");
    writer.Write(value.WireStatus);

    if (screenshotId is not null) {
      writer.PropertyName("screenshotId");
      writer.Write(screenshotId);
    }

    if (loaded is not null) {
      writer.PropertyName("screenshot");
      DashboardDetailStateValueWriter.screenshotWriter.Write(writer, loaded.Screenshot);

      writer.PropertyName("isSaving");
      writer.Write(loaded.IsSaving);

      writer.PropertyName("isDeleting");
      writer.Write(loaded.IsDeleting);
    }

    if (failed is not null) {
      writer.PropertyName("error");
      failed.Error.Write(writer);
    }

    writer.TypeEnd();
  }
}
