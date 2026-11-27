using System.Collections.Generic;
using System.Xml;
using SimaticML.SW.Blocks;
using SimaticML.SW.Tags;

using SimaticML.SW.WatchAndForceTables;

namespace SimaticML.Helpers
{
    public static class ObjectListHelper
    {
        public static Object_T[] Read(XmlReader reader)
        {
            var items = new List<Object_T>();
            while (reader.MoveToContent() == XmlNodeType.Element)
            {
                switch (reader.Name)
                {
                    case "MultilingualText":
                        var text = new MultilingualText_T();
                        text.ReadXml(reader);
                        items.Add(text);
                        break;
                    case "MultilingualTextItem":
                        var textItem = new MultilingualTextItem_T();
                        textItem.ReadXml(reader);
                        items.Add(textItem);
                        break;
                    case "SW.Blocks.CompileUnit":
                        var compileUnit = new CompileUnit();
                        compileUnit.ReadXml(reader);
                        items.Add(compileUnit);
                        break;
                    case "SW.Tags.PlcTag":
                        var plcTag = new PlcTag();
                        plcTag.ReadXml(reader);
                        items.Add(plcTag);
                        break;
                    case "SW.Tags.PlcUserConstant":
                        var plcConstant = new PlcUserConstant();
                        plcConstant.ReadXml(reader);
                        items.Add(plcConstant);
                        break;
                    case "SW.WatchAndForceTables.PlcWatchTableEntry":
                        var plcWatchEntry = new PlcWatchTableEntry();
                        plcWatchEntry.ReadXml(reader);
                        items.Add(plcWatchEntry);
                        break;
                    case "SW.WatchAndForceTables.PlcTableCommentEntry":
                        var plcWatchComment = new PlcTableCommentEntry();
                        plcWatchComment.ReadXml(reader);
                        items.Add(plcWatchComment);
                        break;

                    default:
                        reader.Skip();
                        break;
                }
            }

            reader.ReadEndElement();

            return items.ToArray();
        }

        public static void Write(XmlWriter writer, Object_T item)
        {
            if (item != null)
            {
                switch(item)
                {
                    case MultilingualText_T text:
                        writer.WriteStartElement("MultilingualText");
                        text.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case MultilingualTextItem_T textItem:
                        writer.WriteStartElement("MultilingualTextItem");
                        textItem.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case CompileUnit compileUnit:
                        compileUnit.WriteXml(writer);
                        break;
                    case PlcTag plcTag:
                        plcTag.WriteXml(writer);
                        break;
                    case PlcUserConstant plcConstant:
                        plcConstant.WriteXml(writer);
                        break;
                    case PlcWatchTableEntry plcWatchEntry:
                        plcWatchEntry.WriteXml(writer);
                        break;
                    case PlcTableCommentEntry plcWatchComment:
                        plcWatchComment.WriteXml(writer);
                        break;
                }
            }
            
        }
    }
}
