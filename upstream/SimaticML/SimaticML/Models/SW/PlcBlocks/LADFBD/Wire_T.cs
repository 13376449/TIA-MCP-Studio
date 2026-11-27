using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.LADFBD
{
    public interface IWire : IEnumerable<ObjectBase>
    {
        int UId { get; set; }
    }
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD => SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + </item>
    /// <item>SW.PlcBlocks.LADFBD_v2 => SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.LADFBD_v3 => SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.LADFBD_v4 => SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.LADFBD_v5 => SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Wire", IsNullable = false)]
    public class Wire_T : ObjectBase, IWire
    {
        //[XmlElement("IdentCon", typeof(IdentCon_T))]
        //[XmlElement("NameCon", typeof(NameCon_T))]
        //[XmlElement("OpenCon", typeof(OpenCon_T))]
        //[XmlElement("Openbranch", typeof(Openbranch_T))]
        //[XmlElement("Powerrail", typeof(Powerrail_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int index] { get => Items[index]; set => Items[index] = value; }

        [XmlAttribute]
        public int UId { get; set; }

        public IEnumerator<ObjectBase> GetEnumerator()
        {
            if (Items is null) yield break;

            foreach (var item in Items)
                yield return item;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "IdentCon":
                    var identCon = new IdentCon_T();
                    identCon.ReadXml(reader);
                    Items.Add(identCon);
                    break;
                case "NameCon":
                    var nameCon = new NameCon_T();
                    nameCon.ReadXml(reader);
                    Items.Add(nameCon);
                    break;
                case "OpenCon":
                    var openCon = new OpenCon_T();
                    openCon.ReadXml(reader);
                    Items.Add(openCon);
                    break;
                case "Openbranch":
                    var openBranch = new Openbranch_T();
                    openBranch.ReadXml(reader);
                    Items.Add(openBranch);
                    break;
                case "Powerrail":
                    var powerrail = new Powerrail_T();
                    powerrail.ReadXml(reader);
                    Items.Add(powerrail);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case IdentCon_T identCon:
                            writer.WriteStartElement("IdentCon");
                            identCon.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case NameCon_T nameCon:
                            writer.WriteStartElement("NameCon");
                            nameCon.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case OpenCon_T openCon:
                            writer.WriteStartElement("OpenCon");
                            openCon.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Openbranch_T openbranch:
                            writer.WriteStartElement("Openbranch");
                            openbranch.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Powerrail_T powerrail:
                            writer.WriteStartElement("Powerrail");
                            powerrail.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
