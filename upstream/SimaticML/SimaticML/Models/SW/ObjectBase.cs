using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW
{
    public abstract class ObjectBase : IXmlSerializable
    {
        public System.Xml.Schema.XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                ReadAttributes(reader);
            }

            reader.MoveToContent();
            if (!reader.IsEmptyElement)
            {
                reader.Read();
                while (reader.MoveToContent() == XmlNodeType.Element)
                {
                    ReadElements(reader);
                }
                reader.ReadEndElement();
            }
            else
            {
                reader.Read();
            }
        }

        internal protected abstract void ReadAttributes(XmlReader reader);
        internal protected abstract void ReadElements(XmlReader reader);


        public void WriteXml(System.Xml.XmlWriter writer)
        {
            WriteAttributes(writer);
            WriteElements(writer);
        }

        internal protected abstract void WriteAttributes(XmlWriter writer);
        internal protected abstract void WriteElements(XmlWriter writer);

        internal protected void ReadEnumerations(XmlReader reader, Action readAttributes, Action readElements)
        {
            while (reader.MoveToNextAttribute())
            {
                readAttributes();
            }

            reader.MoveToContent();
            if (!reader.IsEmptyElement)
            {
                reader.Read();
                while (reader.MoveToContent() == XmlNodeType.Element)
                {
                    readElements();
                }
                reader.ReadEndElement();
            }
            else
            {
                reader.Read();
            }
        }
    }
}
