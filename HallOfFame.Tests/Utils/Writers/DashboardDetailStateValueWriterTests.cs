using System.Collections.Generic;
using System.Linq;
using Game.UI.Localization;
using HallOfFame.Domain;
using HallOfFame.Services;
using HallOfFame.Utils.Writers;
using Xunit;

namespace HallOfFame.Tests.Utils.Writers;

public sealed class DashboardDetailStateValueWriterTests {
  /// <inheritdoc cref="DashboardStateValueWriterTests.Write_EveryStatus_KeepsOneShapePerTypeName"/>
  [Fact]
  public void Write_EveryStatus_KeepsOneShapePerTypeName() {
    var jsonWriter = new ShapeRecordingJsonWriter();
    var writer = new DashboardDetailStateValueWriter();

    writer.Write(jsonWriter, new DashboardDetailState.Closed());
    writer.Write(jsonWriter, new DashboardDetailState.Loading("a"));
    writer.Write(
      jsonWriter,
      new DashboardDetailState.Loaded(
        new Screenshot {
          Id = "a"
        }
      )
    );
    writer.Write(
      jsonWriter,
      new DashboardDetailState.Failed("a", LocalizedString.Id("HallOfFame.Error"))
    );
    writer.Write(jsonWriter, new DashboardDetailState.Closed());

    Assert.Empty(jsonWriter.ConflictingTypeNames);
  }

  /// <inheritdoc cref="DashboardStateValueWriterTests.Write_EachStatus_WritesItsWireShape"/>
  [Fact]
  public void Write_EachStatus_WritesItsWireShape() {
    const string typeName = "HallOfFame.Services.DashboardDetailState?";

    string[] pinnedProperties = ["status=", "screenshotId=", "isSaving=", "isDeleting="];

    var jsonWriter = new ShapeRecordingJsonWriter();
    var writer = new DashboardDetailStateValueWriter();

    var screenshot = new Screenshot {
      Id = "a"
    };

    writer.Write(jsonWriter, new DashboardDetailState.Closed());
    writer.Write(jsonWriter, new DashboardDetailState.Loading("a"));
    writer.Write(jsonWriter, new DashboardDetailState.Loaded(screenshot, IsSaving: true));
    writer.Write(jsonWriter, new DashboardDetailState.Loaded(screenshot, IsDeleting: true));
    writer.Write(
      jsonWriter,
      new DashboardDetailState.Failed("b", LocalizedString.Id("HallOfFame.Error"))
    );

    Assert.Equal(
      new Dictionary<string, List<string>> {
        [$"{typeName}Id=False&Screenshot=False&Error=False"] = ["status"],
        [$"{typeName}Id=True&Screenshot=False&Error=False"] = ["status,screenshotId"],
        [$"{typeName}Id=True&Screenshot=True&Error=False"] = [
          "status,screenshotId,screenshot,isSaving,isDeleting"
        ],
        [$"{typeName}Id=True&Screenshot=False&Error=True"] = ["status,screenshotId,error"]
      },
      jsonWriter.Shapes
        .Where(static shape => shape.Key.StartsWith(typeName))
        .ToDictionary(static shape => shape.Key, static shape => shape.Value)
    );

    Assert.Equal(
      [
        "status=closed",
        "status=loading",
        "screenshotId=a",
        "status=loaded",
        "screenshotId=a",
        "isSaving=True",
        "isDeleting=False",
        "status=loaded",
        "screenshotId=a",
        "isSaving=False",
        "isDeleting=True",
        "status=error",
        "screenshotId=b"
      ],
      jsonWriter.Values.Where(value => pinnedProperties.Any(value.StartsWith))
    );
  }
}
