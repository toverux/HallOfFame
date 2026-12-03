using System;
using System.IO;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;
using Xunit;

namespace HallOfFame.Tests;

public sealed class GameUIModuleUrlTests {
  /// <summary>
  /// The game serves a mod's UI module and its assets under <c>coui://ui-mods/</c>, the URL the
  /// mod's error reporting matches stacks against and its images load from.
  /// Read in the IL, as constructing a <c>UIModuleAsset</c> reaches Unity off-engine.
  /// </summary>
  [Fact]
  public void TheGame_ServesUIModulesUnderUIMods() {
    using var assembly = AssemblyDefinition.ReadAssembly(
      Path.Combine(AppContext.BaseDirectory, "Colossal.IO.AssetDatabase.dll")
    );

    var literals = assembly.MainModule
      .GetType("Colossal.IO.AssetDatabase.UIModuleAsset")
      ?.Properties.FirstOrDefault(static property => property.Name == "couiPath")
      ?.GetMethod?.Body.Instructions
      .Where(static instruction => instruction.OpCode == OpCodes.Ldstr)
      .Select(static instruction => (string) instruction.Operand)
      .ToArray();

    Assert.True(
      literals is ["coui://ui-mods/"],
      "The game serves mods' UI modules from another URL since a game update: the mod's UI " +
      "errors go unreported and its images stop loading. Read the new URL in " +
      "UIModuleAsset.couiPath, then update BUNDLE_URL in error-reporting.ts, publicPath in " +
      "build.ts, --url-prefix in scripts/upload-sourcemaps.ts, the image URLs in Settings.cs and " +
      "StatsNotificationSystem.cs, and this test."
    );
  }
}
