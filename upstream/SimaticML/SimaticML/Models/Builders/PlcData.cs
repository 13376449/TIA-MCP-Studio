using System.Diagnostics;

namespace SimaticML.Models
{
    [DebuggerDisplay("{Name} : {BitOffset}")]
    public class PlcData
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string DataType { get; set; } = "Bool";
        public int? BitOffset { get; set; }
        public int? BitLength { get; set; }
    }
}
