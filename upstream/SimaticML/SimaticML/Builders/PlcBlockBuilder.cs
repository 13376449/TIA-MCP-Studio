using System;

namespace SimaticML.Builders
{
    public class PlcBlockBuilder
    {
        public uint TiaPortalVersion { get; set; } = 20;
        public string Culture { get; set; } = "fr-FR";

        //internal static string GetDatatype(Core.Models.DeviceDatatypes? dataType)
        //{
        //    return dataType switch
        //    {
        //        Core.Models.DeviceDatatypes.BooleanT => "Bool",
        //        Core.Models.DeviceDatatypes.OctetStringT => "Byte",
        //        Core.Models.DeviceDatatypes.IntegerT => "Int",
        //        Core.Models.DeviceDatatypes.UIntegerT => "Uint",
        //        Core.Models.DeviceDatatypes.Float32T => "Real",
        //        _ => throw new NotImplementedException($"Datatype {dataType} is not implemented yet.")
        //    };
        //}
    }
}
