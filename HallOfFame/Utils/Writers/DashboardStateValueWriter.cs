using Colossal.UI.Binding;
using HallOfFame.Domain;
using HallOfFame.Services;

namespace HallOfFame.Utils.Writers;

/// <summary>
/// Outbound C# to cohtml UI-binding writer for <see cref="DashboardState"/>:
/// the status, and only the payload that status carries,
/// the UI's type being a union keyed on the status.
/// </summary>
internal sealed class DashboardStateValueWriter : IWriter<DashboardState> {
  private static readonly CollectionWriter<DashboardScreenshot> screenshotsWriter =
    new(new DashboardScreenshotValueWriter());

  private static readonly CreatorStatsValueWriter statsWriter = new();

  public void Write(IJsonWriter writer, DashboardState value) {
    var loaded = value as DashboardState.Loaded;
    var failed = value as DashboardState.Failed;

    // cohtml caches an object's shape by its type name and crashes the game when a later write
    // under that name carries other properties, so the payload a status adds is in the name.
    writer.TypeBegin(
      $"{typeof(DashboardState).FullName}" +
      $"?Collection={loaded is not null}&Error={failed is not null}"
    );

    writer.PropertyName("status");
    writer.Write(value.WireStatus);

    if (loaded is not null) {
      writer.PropertyName("screenshots");
      DashboardStateValueWriter.screenshotsWriter.Write(writer, loaded.Screenshots);

      writer.PropertyName("stats");
      DashboardStateValueWriter.statsWriter.Write(writer, loaded.Stats);
    }

    if (failed is not null) {
      writer.PropertyName("error");
      failed.Error.Write(writer);
    }

    writer.TypeEnd();
  }
}
