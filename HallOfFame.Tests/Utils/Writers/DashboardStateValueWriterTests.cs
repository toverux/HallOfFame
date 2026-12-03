using System.Collections.Generic;
using System.Linq;
using Game.UI.Localization;
using HallOfFame.Domain;
using HallOfFame.Services;
using HallOfFame.Utils.Writers;
using Xunit;

namespace HallOfFame.Tests.Utils.Writers;

public sealed class DashboardStateValueWriterTests {
  /// <summary>
  /// cohtml caches an object's shape by its type name and crashes the game in V8 when a later
  /// write under that name carries other properties, as the state does from one status to the next.
  /// </summary>
  [Fact]
  public void Write_EveryStatus_KeepsOneShapePerTypeName() {
    var jsonWriter = new ShapeRecordingJsonWriter();
    var writer = new DashboardStateValueWriter();

    writer.Write(jsonWriter, new DashboardState.Closed());
    writer.Write(jsonWriter, new DashboardState.Loading());
    writer.Write(
      jsonWriter,
      new DashboardState.Loaded([new DashboardScreenshot()], new CreatorStats())
    );
    writer.Write(jsonWriter, new DashboardState.Failed(LocalizedString.Id("HallOfFame.Error")));
    writer.Write(jsonWriter, new DashboardState.Closed());

    Assert.Empty(jsonWriter.ConflictingTypeNames);
  }

  /// <summary>
  /// Pins the wire format the UI's binding type reads: each status's name, the type name it is
  /// written under, and the properties it alone carries.
  /// </summary>
  [Fact]
  public void Write_EachStatus_WritesItsWireShape() {
    const string typeName = "HallOfFame.Services.DashboardState?";

    var jsonWriter = new ShapeRecordingJsonWriter();
    var writer = new DashboardStateValueWriter();

    writer.Write(jsonWriter, new DashboardState.Closed());
    writer.Write(jsonWriter, new DashboardState.Loading());
    writer.Write(
      jsonWriter,
      new DashboardState.Loaded([new DashboardScreenshot()], new CreatorStats())
    );
    writer.Write(jsonWriter, new DashboardState.Failed(LocalizedString.Id("HallOfFame.Error")));

    Assert.Equal(
      new Dictionary<string, List<string>> {
        [$"{typeName}Collection=False&Error=False"] = ["status"],
        [$"{typeName}Collection=True&Error=False"] = ["status,screenshots,stats"],
        [$"{typeName}Collection=False&Error=True"] = ["status,error"]
      },
      jsonWriter.Shapes
        .Where(static shape => shape.Key.StartsWith(typeName))
        .ToDictionary(static shape => shape.Key, static shape => shape.Value)
    );

    Assert.Equal(
      ["status=closed", "status=loading", "status=loaded", "status=error"],
      jsonWriter.Values.Where(static value => value.StartsWith("status="))
    );
  }
}
