using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IPermanentOperations : IEnumerable<IPermanentOperation>
    {
        Common.IComment_T Title { get; set; }
        Common.IComment_T Comment { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PostOperations", IsNullable = false)]
    public class PermanentOperations_T : ObjectBase, IPermanentOperations
    {
        public Common.IComment_T Title { get; set; }

        public Common.IComment_T Comment { get; set; }

        [XmlElement("PermanentOperation")]
        protected internal List<IPermanentOperation> PermanentOperations { get; set; }
        public IPermanentOperation this[int key] { get => PermanentOperations[key]; set => PermanentOperations[key] = value; }

        public IEnumerator<IPermanentOperation> GetEnumerator()
        {
            if (PermanentOperations is null) yield break;

            foreach (var operation in PermanentOperations)
                yield return operation;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Title):
                    var title = new Common.Comment_T();
                    title.ReadXml(reader);
                    Title = title;
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "PermanentOperation":
                    var operation = new PermanentOperation_T();
                    operation.ReadXml(reader);
                    PermanentOperations.Add(operation);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PermanentOperations?.Count > 0)
                foreach (var item in PermanentOperations)
                    switch (item)
                    {
                        case PermanentOperations_T permanentOperation:
                            writer.WriteStartElement("PermanentOperation");
                            permanentOperation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2 </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PostOperations", IsNullable = false)]
    public class PermanentOperations_T_v2 : PermanentOperations_T, IPermanentOperations
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Title):
                    var title = new Common.Comment_T_v2();
                    title.ReadXml(reader);
                    Title = title;
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "PermanentOperation":
                    var operation = new PermanentOperation_T_v2();
                    operation.ReadXml(reader);
                    PermanentOperations.Add(operation);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {

            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PermanentOperations?.Count > 0)
                foreach (var item in PermanentOperations)
                    switch (item)
                    {
                        case PermanentOperations_T_v2 permanentOperation:
                            writer.WriteStartElement("PermanentOperation");
                            permanentOperation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PostOperations", IsNullable = false)]
    public class PermanentOperations_T_v4 : PermanentOperations_T_v2, IPermanentOperations
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "PermanentOperation":
                    var operation = new PermanentOperation_T_v4();
                    operation.ReadXml(reader);
                    PermanentOperations.Add(operation);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PermanentOperations?.Count > 0)
                foreach (var item in PermanentOperations)
                    switch (item)
                    {
                        case PermanentOperations_T_v4 permanentOperation:
                            writer.WriteStartElement("PermanentOperation");
                            permanentOperation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PostOperations", IsNullable = false)]
    public class PermanentOperations_T_v5 : PermanentOperations_T_v4, IPermanentOperations
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "PermanentOperation":
                    var operation = new PermanentOperation_T_v5();
                    operation.ReadXml(reader);
                    PermanentOperations.Add(operation);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PermanentOperations?.Count > 0)
                foreach (var item in PermanentOperations)
                    switch (item)
                    {
                        case PermanentOperations_T_v5 permanentOperation:
                            writer.WriteStartElement("PermanentOperation");
                            permanentOperation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PostOperations", IsNullable = false)]
    public class PermanentOperations_T_v6 : PermanentOperations_T_v5, IPermanentOperations
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "PermanentOperation":
                    var operation = new PermanentOperation_T_v6();
                    operation.ReadXml(reader);
                    PermanentOperations.Add(operation);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndDocument();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PermanentOperations?.Count > 0)
                foreach (var item in PermanentOperations)
                    switch (item)
                    {
                        case PermanentOperations_T_v6 permanentOperation:
                            writer.WriteStartElement("PermanentOperation");
                            permanentOperation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
