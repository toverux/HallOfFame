using System;
using System.Collections.Generic;
using System.Globalization;
using Colossal.Json;

namespace HallOfFame.Domain;

/// <summary>
/// The conditions a screenshot was taken in, an open map of names to numbers, text, or booleans
/// that the mod recorded at upload and the server returns as is, each value keeping its JSON type.
/// </summary>
[JsonConverter(typeof(Converter))]
internal sealed class RenderConditions : Dictionary<string, RenderConditionValue> {
  /// <summary>
  /// Colossal.Json decodes no value into <see cref="object"/>, so the map is read from its raw
  /// JSON object.
  /// </summary>
  internal sealed class Converter : IJsonConverter {
    public Variant ObjectToJson(object value) => throw new NotSupportedException();

    public object ObjectFromJson(Variant data) {
      var conditions = new RenderConditions();

      if (data is not ProxyObject proxyObject) {
        return conditions;
      }

      // net48's KeyValuePair has no deconstruction.
      foreach (var entry in proxyObject) {
        RenderConditionValue? decoded = entry.Value switch {
          ProxyNumber number => number.ToDouble(CultureInfo.InvariantCulture),
          ProxyString text => text.ToString(CultureInfo.InvariantCulture),
          ProxyBoolean boolean => boolean.ToBoolean(CultureInfo.InvariantCulture),
          _ => null
        };

        // The server accepts no other kind of value; one is dropped rather than failing the
        // screenshot's decode.
        if (decoded is {} value) {
          conditions[entry.Key] = value;
        }
      }

      return conditions;
    }
  }
}

/// <summary>
/// A render condition's value, of one of the JSON types the server accepts for it.
/// </summary>
internal union RenderConditionValue(double, string, bool);
