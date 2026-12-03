using System.Globalization;
using System.Threading;
using Colossal.Json;
using HallOfFame.Domain;
using Xunit;

namespace HallOfFame.Tests.Domain;

public sealed class ScreenshotTests {
  /// <summary>
  /// The conditions are an open map, so each value keeps the type it was uploaded with, which the
  /// UI tells apart.
  /// </summary>
  [Fact]
  public void Decode_RenderConditions_KeepsEachValueType() {
    var screenshot = JSON.MakeInto<Screenshot>(
      JSON.Load(
        """
        {
          "renderConditions": {
            "time.hour": 14.5,
            "climate.season": "Summer",
            "options.dayNightVisuals": false,
            "nested": { "ignored": 1 }
          }
        }
        """
      )
    );

    Assert.Equal(14.5, Assert.IsType<double>(screenshot.RenderConditions["time.hour"].Value));
    Assert.Equal(
      "Summer",
      Assert.IsType<string>(screenshot.RenderConditions["climate.season"].Value)
    );
    Assert.False(Assert.IsType<bool>(screenshot.RenderConditions["options.dayNightVisuals"].Value));

    // The server accepts no other kind of value, so one is dropped rather than failing the decode.
    Assert.False(screenshot.RenderConditions.ContainsKey("nested"));
  }

  /// <summary>
  /// The game runs in the player's culture, whose decimal separator must not reach the values.
  /// </summary>
  [Fact]
  public void Decode_RenderSettings_ReadsNumbersWhateverTheCulture() {
    var previousCulture = Thread.CurrentThread.CurrentCulture;

    Thread.CurrentThread.CurrentCulture = new CultureInfo("fr-FR");

    try {
      var screenshot = JSON.MakeInto<Screenshot>(
        JSON.Load("""{ "renderSettings": { "Time of Day": 14.5 } }""")
      );

      Assert.Equal(14.5, screenshot.RenderSettings["Time of Day"]);
    }
    finally {
      Thread.CurrentThread.CurrentCulture = previousCulture;
    }
  }

  [Fact]
  public void Decode_ThumbnailRankAndReviewFields_AreRead() {
    var screenshot = JSON.MakeInto<Screenshot>(
      JSON.Load(
        """
        {
          "imageUrlThumbnail": "https://cdn/thumb.jpg",
          "rank": "platinum",
          "isReported": true,
          "viewerClicksCount": 7
        }
        """
      )
    );

    Assert.Equal("https://cdn/thumb.jpg", screenshot.ImageUrlThumbnail);
    Assert.Equal("platinum", screenshot.Rank);
    Assert.True(screenshot.IsReported);
    Assert.Equal(7, screenshot.ViewerClicksCount);
  }

  [Fact]
  public void Decode_NullRank_StaysNull() {
    var screenshot = JSON.MakeInto<Screenshot>(JSON.Load("""{ "id": "1", "rank": null }"""));

    Assert.Null(screenshot.Rank);
  }

  [Fact]
  public void Decode_NoRenderConditions_GivesAnEmptyMap() {
    var screenshot = JSON.MakeInto<Screenshot>(JSON.Load("""{ "id": "1" }"""));

    Assert.Empty(screenshot.RenderConditions);
  }
}
