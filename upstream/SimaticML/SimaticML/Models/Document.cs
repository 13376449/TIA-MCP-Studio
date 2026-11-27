using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML
{
    [Serializable]
    //[XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class Document : IXmlSerializable, IEnumerable<Object_T>
    {
        public Engineering Engineering { get; set; }

        public DocumentInfo DocumentInfo { get; set; } = null;
        [XmlIgnore]
        public bool DocumentInfoSpecified { get; set; }

        [XmlElement("SW.Blocks.OB", typeof(SW.Blocks.OB))]
        [XmlElement("SW.Blocks.FC", typeof(SW.Blocks.FC))]
        [XmlElement("SW.Blocks.FB", typeof(SW.Blocks.FB))]
        [XmlElement("SW.Blocks.GlobalDB", typeof(SW.Blocks.GlobalDB))]
        [XmlElement("SW.Blocks.InstanceDB", typeof(SW.Blocks.InstanceDB))]
        [XmlElement("SW.Blocks.ArrayDB", typeof(SW.Blocks.ArrayDB))]

        [XmlElement("SW.Tags.PlcTagTable", typeof(SW.Tags.PlcTagTable))]
        [XmlElement("SW.Types.PlcStruct", typeof(SW.Types.PlcStruct))]

        [XmlElement("SW.WatchAndForceTables.PlcWatchTable", typeof(SW.WatchAndForceTables.PlcWatchTable))]
        private Object_T[] Items { get; set; }

        public Object_T this[int key]  {  get => Items[key];  set => Items[key] = value;  }

        public void Add(Object_T item)
        {
            if (Items == null)
            {
                Items = new Object_T[] { item };
            }
            else
            {
                var itemList = new List<Object_T>(Items) { item };
                Items = itemList.ToArray();
            }
        }

        public XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            if (!reader.IsEmptyElement)
            {
                reader.Read();

                if(reader.Name == "Engineering")
                {
                    var engineering = new Engineering();
                    engineering.ReadXml(reader);
                    Engineering = engineering;
                }

                if (reader.Name == "DocumentInfo")
                {
                    var docSerialize = new XmlSerializer(typeof(DocumentInfo));
                    if (docSerialize.Deserialize(reader) is DocumentInfo documentInfo)
                    {
                        DocumentInfo = documentInfo;
                        DocumentInfoSpecified = true;
                    }
                    else
                    {
                        DocumentInfo = null;
                        DocumentInfoSpecified = false;
                    }
                }
                else
                {
                    DocumentInfo = null;
                    DocumentInfoSpecified = false;
                }

                var items = new List<Object_T>();
                while (reader.MoveToContent() == XmlNodeType.Element)
                {
                    switch (reader.Name)
                    {
                        case "SW.Blocks.OB":
                            var ob = new SW.Blocks.OB();
                            ob.ReadXml(reader);
                            items.Add(ob);
                            break;
                        case "SW.Blocks.FC":
                            var fc = new SW.Blocks.FC();
                            fc.ReadXml(reader);
                            items.Add(fc);
                            break;
                        case "SW.Blocks.FB":
                            var fb = new SW.Blocks.FB();
                            fb.ReadXml(reader);
                            items.Add(fb);
                            break;
                        case "SW.Blocks.GlobalDB":
                            var globalDb = new SW.Blocks.GlobalDB();
                            globalDb.ReadXml(reader);
                            items.Add(globalDb);
                            break;
                        case "SW.Blocks.InstanceDB":
                            var instanceDb = new SW.Blocks.InstanceDB();
                            instanceDb.ReadXml(reader);
                            items.Add(instanceDb);
                            break;
                        case "SW.Blocks.ArrayDB":
                            var arrayDb = new SW.Blocks.ArrayDB();
                            arrayDb.ReadXml(reader);
                            items.Add(arrayDb);
                            break;

                        case "SW.Tags.PlcTagTable":
                            var plcTagTable = new SW.Tags.PlcTagTable();
                            plcTagTable.ReadXml(reader);
                            items.Add(plcTagTable);
                            break;

                        case "SW.Types.PlcStruct":
                            var plcStruct = new SW.Types.PlcStruct();
                            plcStruct.ReadXml(reader);
                            items.Add(plcStruct);
                            break;

                        case "SW.WatchAndForceTables.PlcWatchTable":
                            var plcWatchTables = new SW.WatchAndForceTables.PlcWatchTable();
                            plcWatchTables.ReadXml(reader);
                            items.Add(plcWatchTables);
                            break;
                    }
                }
                if (items.Count > 0) Items = items.ToArray();
            }
            reader.ReadEndElement();
        }

        public void WriteXml(XmlWriter writer)
        {
            Engineering.WriteXml(writer);
            if (DocumentInfoSpecified)
            {
                writer.WriteStartElement("DocumentInfo");

                var docSerialize = new XmlSerializer(typeof(DocumentInfo));
                docSerialize.Serialize(writer, DocumentInfo);

                writer.WriteEndElement();
            }

            foreach (var item in Items)
            {
                switch(item)
                {
                    case SW.Blocks.OB ob:
                        ob.WriteXml(writer);
                        break;
                    case SW.Blocks.FC fc:
                        fc.WriteXml(writer);
                        break;
                    case SW.Blocks.FB fb:
                        fb.WriteXml(writer);
                        break;
                    case SW.Blocks.GlobalDB globalDb:
                        globalDb.WriteXml(writer);
                        break;
                    case SW.Blocks.InstanceDB instanceDb:
                        instanceDb.WriteXml(writer);
                        break;
                    case SW.Blocks.ArrayDB arrayDb:
                        arrayDb.WriteXml(writer);
                        break;
                    case SW.Tags.PlcTagTable plcTagTable:
                        plcTagTable.WriteXml(writer);
                        break;
                    case SW.Types.PlcStruct plcStruct:
                        plcStruct.WriteXml(writer);
                        break;
                    case SW.WatchAndForceTables.PlcWatchTable plcWatchTables:
                        plcWatchTables.WriteXml(writer);
                        break;
                }
            }

        }

        public IEnumerator<Object_T> GetEnumerator()
        {
            foreach (var item in Items)
            {
                yield return item;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

    }
}
