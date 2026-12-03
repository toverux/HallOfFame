using System.IO;
using System.Linq;
using System.Threading.Tasks;
using HallOfFame.Domain;
using HallOfFame.Http;

namespace HallOfFame.Services;

/// <summary>
/// Downloads a screenshot's 4K image and writes it to disk under a creator/city/date filename.
/// The slideshow saves another creator's screenshot with it, and the Creator Dashboard downloads
/// the player's own; it owns no UI state and reports nothing, leaving the progress indicator and
/// error policy to the caller.
/// </summary>
internal sealed class ScreenshotExporter(IHallOfFameApi api) {
  /// <summary>
  /// The characters Windows refuses in a file name, set out in full rather than read from
  /// <see cref="Path.GetInvalidFileNameChars"/>, which lists only <c>/</c> and NUL off Windows.
  /// </summary>
  private static readonly char[] ReservedFileNameChars = [
    '<', '>', ':', '"', '/', '\\', '|', '?', '*'
  ];

  /// <summary>
  /// Downloads the screenshot's 4K image and writes it into <paramref name="directory"/>, returning
  /// the full path of the written file.
  /// Errors (network or I/O) are propagated to the caller.
  /// </summary>
  internal async Task<string> Export(Screenshot screenshot, string directory) {
    var imageBytes = await api.DownloadImage(screenshot.ImageUrl4K);

    var filePath = Path.Combine(directory, ScreenshotExporter.FileName(screenshot));

    await Task.Run(() => {
        Directory.CreateDirectory(directory);
        File.WriteAllBytes(filePath, imageBytes);
      }
    );

    return filePath;
  }

  /// <summary>
  /// The file name, the creator's name left out when the server sent none.
  /// The server lets a creator name hold any character, so the reserved ones are replaced: one
  /// would fail the write, and a separator would move it out of the directory.
  /// </summary>
  private static string FileName(Screenshot screenshot) {
    var creatorPrefix = screenshot.Creator?.CreatorName is { Length: > 0 } creatorName
      ? $"{creatorName} - "
      : string.Empty;

    var fileName = $"{creatorPrefix}{screenshot.CityName} - " +
      $"{screenshot.CreatedAt.ToLocalTime():yyyy.MM.dd HH.mm.ss}";

    var safeFileName = string.Concat(
      fileName.Select(character =>
        character < ' ' || ScreenshotExporter.ReservedFileNameChars.Contains(character)
          ? '_'
          : character
      )
    );

    return $"{safeFileName}.jpg";
  }
}
