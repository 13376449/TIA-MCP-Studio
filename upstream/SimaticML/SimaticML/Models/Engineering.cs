using System;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML
{
    [Serializable]
    public class Engineering : IXmlSerializable
    {
        [XmlAttribute("version")]
        public string Version { get; set; }

        public XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                switch (reader.LocalName)
                {
                    case "version" :
                        Version = reader.ReadContentAsString();
                        break;

                    default:
                        break;
                }
            }
            reader.MoveToContent();
            if(!reader.IsEmptyElement)
            {
                reader.Read();
                throw new NotImplementedException();
            }

            if (reader.IsStartElement())
                reader.Read();
            else
                reader.ReadEndElement();
        }

        public void WriteXml(XmlWriter writer)
        {
            writer.WriteStartElement("Engineering");
            writer.WriteAttributeString("version", Version);
            writer.WriteEndElement();
        }
    }
}
