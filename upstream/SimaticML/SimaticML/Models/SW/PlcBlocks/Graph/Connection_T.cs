using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IConnection
    {
        INode NodeFrom { get; set; }
        INode NodeTo { get; set; }
        Link_TE LinkType { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2 </item>
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Connection", IsNullable = false)]
    public class Connection_T : ObjectBase, IConnection
    {
        public INode NodeFrom { get; set; }

        public INode NodeTo { get; set; }

        public Link_TE LinkType { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(NodeFrom):
                    var nodeFrom = new Node_T();
                    nodeFrom.ReadXml(reader);
                    NodeFrom = nodeFrom;
                    break;
                case nameof(NodeTo):
                    var nodeTo = new Node_T();
                    nodeTo.ReadXml(reader);
                    NodeTo = nodeTo;
                    break;

                case nameof(LinkType):
                    Enum.TryParse<Link_TE>(reader.ReadElementContentAsString(), out var linkType);
                    LinkType = linkType;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (NodeFrom is Node_T nodeFrom)
            {
                writer.WriteStartElement("NodeFrom");
                nodeFrom.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (NodeTo is Node_T nodeTo)
            {
                writer.WriteStartElement("NodeTo");
                nodeTo.WriteXml(writer);
                writer.WriteEndElement();
            }

            writer.WriteElementString(nameof(LinkType), LinkType.ToString());
        }
    }
}
