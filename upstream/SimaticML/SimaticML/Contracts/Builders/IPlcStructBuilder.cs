using System.Collections.Generic;

using SimaticML.Models;

namespace SimaticML.Contracts.Builders
{
    public interface IPlcStructBuilder
    {
        SimaticML.Document Build(uint tiaVersion, string blocName, List<PlcData> dataStructures);
    }
}
