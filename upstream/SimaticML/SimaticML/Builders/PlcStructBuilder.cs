using System.Collections.Generic;

using SimaticML.Contracts.Builders;
using SimaticML.Models;

namespace SimaticML.Builders
{
    public class PlcStructBuilder : PlcBlockBuilder, IPlcStructBuilder
    {
        SimaticML.Document IPlcStructBuilder.Build(uint tiaVersion, string blocName, List<PlcData> dataStructures)
        {
            var document = new SimaticML.Document
            {
                Engineering = new SimaticML.Engineering { Version = $"V{tiaVersion}" },
                DocumentInfoSpecified = false,
            };

            var id = 0;
            var plcStruct = new SimaticML.SW.Types.PlcStruct
            {
                ID = $"{id++}",
                Attributes = new SimaticML.SW.Types.AttributeListStruct
                {
                    Name = blocName,
                    NameSpecified = true,
                    Interface = new SW.Interface_T(),
                },
            };

            List<SW.Common.IAttributeBase> attributesMembers = new List<SW.Common.IAttributeBase>
            {
                new SW.Common.BooleanAttribute_T_v2
                {
                    Name = "ExternalAccessible",
                    SystemDefined = true,
                    Value = false
                },
                new SW.Common.BooleanAttribute_T_v2
                {
                    Name = "ExternalVisible",
                    SystemDefined = true,
                    Value = false
                },
                new SW.Common.BooleanAttribute_T_v2
                {
                    Name = "ExternalWritable",
                    SystemDefined = true,
                    Value = false
                }
            };

            List<SimaticML.SW.InterfaceSections.IMember> members = new List<SW.InterfaceSections.IMember>();

            foreach (var dataStructure in dataStructures)
            {
                var member = new SimaticML.SW.InterfaceSections.Member_T_v5
                {
                    Name = dataStructure.Name,
                    Datatype = dataStructure.DataType,
                    Attributes = attributesMembers,
                };
                members.Add(member);
            }

            plcStruct.Attributes.Interface.Add(new SimaticML.SW.InterfaceSections.Sections_T_v5
            {
                new SimaticML.SW.InterfaceSections.Section_T_v5
                {
                    Name = SW.Common.SectionName_TE.None,
                    Members = members
                }
            });

            var comment = new MultilingualText_T
            {
                ID = $"{id++}",
                CompositionName = "Comment",
                CompositionNameSpecified = true,
            };
            comment.Add(new MultilingualTextItem_T
            {
                ID = $"{id++}",
                CompositionName = "Items",
                CompositionNameSpecified = true,
                Culture = Culture,
                Text = ""
            });
            plcStruct.Add(comment);

            var title = new MultilingualText_T
            {
                ID = $"{id++}",
                CompositionName = "Title",
                CompositionNameSpecified = true,
            };
            title.Add(new MultilingualTextItem_T
            {
                ID = $"{id++}",
                CompositionName = "Items",
                CompositionNameSpecified = true,
                Culture = Culture,
                Text = ""
            });
            plcStruct.Add(title);

            document.Add(plcStruct);

            return document;
        }
    }
}
