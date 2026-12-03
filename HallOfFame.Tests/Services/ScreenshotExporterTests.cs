using System;
using System.IO;
using System.Threading.Tasks;
using HallOfFame.Domain;
using HallOfFame.Services;
using HallOfFame.Tests.Http;
using Xunit;

namespace HallOfFame.Tests.Services;

public sealed class ScreenshotExporterTests {
  /// <summary>
  /// The server lets a creator name hold any character, and the file name embeds it: a character
  /// Windows refuses would fail every save, and a separator would move it out of the directory.
  /// </summary>
  [Fact]
  public async Task Export_CreatorNameWithReservedCharacters_ReplacesThem() {
    var directory = ScreenshotExporterTests.CreateTempDirectory();

    try {
      var filePath = await ScreenshotExporterTests.CreateExporter()
        .Export(ScreenshotExporterTests.MakeScreenshot("a/b\\c:d*e?f\"g<h>i|j"), directory);

      Assert.Equal(directory, Path.GetDirectoryName(filePath));
      Assert.Equal(
        "a_b_c_d_e_f_g_h_i_j - Paris - 2026.01.02 03.04.05.jpg",
        Path.GetFileName(filePath)
      );
      Assert.Equal([1, 2, 3], File.ReadAllBytes(filePath));
    }
    finally {
      Directory.Delete(directory, recursive: true);
    }
  }

  [Fact]
  public async Task Export_NoCreatorName_LeavesTheCreatorOut() {
    var directory = ScreenshotExporterTests.CreateTempDirectory();

    try {
      var filePath = await ScreenshotExporterTests.CreateExporter()
        .Export(ScreenshotExporterTests.MakeScreenshot(null), directory);

      Assert.Equal("Paris - 2026.01.02 03.04.05.jpg", Path.GetFileName(filePath));
    }
    finally {
      Directory.Delete(directory, recursive: true);
    }
  }

  private static ScreenshotExporter CreateExporter() =>
    new(
      new FakeApi {
        DownloadImageImpl = _ => Task.FromResult(new byte[] { 1, 2, 3 })
      }
    );

  private static Screenshot MakeScreenshot(string? creatorName) =>
    new() {
      Id = "a",
      CityName = "Paris",
      // Local already, so the name reads the same in every time zone.
      CreatedAt = new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Local),
      Creator = creatorName is null
        ? null
        : new Creator {
          CreatorName = creatorName
        }
    };

  private static string CreateTempDirectory() {
    var path = Path.Combine(Path.GetTempPath(), $"hof-exporter-{Guid.NewGuid():N}");

    Directory.CreateDirectory(path);

    return path;
  }
}
