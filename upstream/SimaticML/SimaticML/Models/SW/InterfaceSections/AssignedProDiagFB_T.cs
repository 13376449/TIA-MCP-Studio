using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.InterfaceSections
{
    public interface IAssignedProDiagFB
    {
        string Value { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_InterfaceSections_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AssignedProDiagFB", IsNullable = false)]
    public class AssignedProDiagFB_T : ObjectBase, IAssignedProDiagFB
    {
        [XmlText]
        public string Value { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            Value = reader.ReadInnerXml();
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            writer.WriteValue(Value);
        }
    }
}
