using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.STL
{
    public interface IStlStatement : IEnumerable<ObjectBase>
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.STL (SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common)
    /// </remarks>
    [Serializable]
    [XmlRoot("StlStatement", IsNullable = false)]
    public class StlStatement_T : ObjectBase, IStlStatement
    {
        //[XmlElement("Comment", typeof(Common.Comment_T), Order = 0 | 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T), Order = 0 | 3)]
        //[XmlElement("LabelDeclaration", typeof(CompileUnitCommon.LabelDeclaration_T), Order = 1)]
        //[XmlElement("StlToken", typeof(StlToken_T), Order = 2)]                 // missing for empty lines
        //[XmlElement("Access", typeof(Access.Access_T), Order = 4)]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        /// <summary>
        /// Not allowed in STL
        /// </summary>
        [XmlAttribute]
        public int? UId { get; set; } = null;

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
                case "Comment":
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;
                case "LabelDeclaration":
                    var label = new CompileUnitCommon.LabelDeclaration_T();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "StlToken":
                    var token = new StlToken_T();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Access":
                    var access = new Access.Access_T();
                    access.ReadXml(reader);
                    Items.Add(access);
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
                        case Common.Comment_T comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case CompileUnitCommon.LabelDeclaration_T label:
                            writer.WriteStartElement("LabelDeclaration");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StlToken_T token:
                            writer.WriteStartElement("StlToken");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Access_T access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.STL_v2 (SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2)
    /// </remarks>
    [Serializable]
    [XmlRoot("StlStatement", IsNullable = false)]
    public class StlStatement_T_v2 : StlStatement_T, IStlStatement
    {
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 0 | 3)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3)]
        //[XmlElement("LabelDeclaration", typeof(CompileUnitCommon.LabelDeclaration_T_v2), Order = 1)]
        //[XmlElement("StlToken", typeof(StlToken_T_v2), Order = 2)]                 // missing for empty lines
        //[XmlElement("Access", typeof(Access.Access_T_v2), Order = 4)]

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
                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Items.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v2();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Items.Add(newLine);
                    break;
                case "LabelDeclaration":
                    var label = new CompileUnitCommon.LabelDeclaration_T_v2();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "StlToken":
                    var token = new StlToken_T_v2();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Access":
                    var access = new Access.Access_T_v2();
                    access.ReadXml(reader);
                    Items.Add(access);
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
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v2 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case CompileUnitCommon.LabelDeclaration_T_v2 label:
                            writer.WriteStartElement("LabelDeclaration");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StlToken_T_v2 token:
                            writer.WriteStartElement("StlToken");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Access_T_v2 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.STL_v3 (SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2)
    /// </remarks>
    [Serializable]
    [XmlRoot("StlStatement", IsNullable = false)]
    public class StlStatement_T_v3 : StlStatement_T_v2, IStlStatement
    {
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 0 | 3)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3)]
        //[XmlElement("LabelDeclaration", typeof(CompileUnitCommon.LabelDeclaration_T_v2), Order = 1)]
        //[XmlElement("StlToken", typeof(StlToken_T_v2), Order = 2)]                 // missing for empty lines
        //[XmlElement("Access", typeof(Access.Access_T_v3), Order = 4)]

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
                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Items.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v2();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Items.Add(newLine);
                    break;
                case "LabelDeclaration":
                    var label = new CompileUnitCommon.LabelDeclaration_T_v2();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "StlToken":
                    var token = new StlToken_T_v2();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Access":
                    var access = new Access.Access_T_v3();
                    access.ReadXml(reader);
                    Items.Add(access);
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
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v2 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case CompileUnitCommon.LabelDeclaration_T_v2 label:
                            writer.WriteStartElement("LabelDeclaration");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StlToken_T_v2 token:
                            writer.WriteStartElement("StlToken");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Access_T_v3 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.STL_v4 (SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlRoot("StlStatement", IsNullable = false)]
    public class StlStatement_T_v4 : StlStatement_T_v2, IStlStatement
    {
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3), Order = 0 | 3)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3)]
        //[XmlElement("LabelDeclaration", typeof(CompileUnitCommon.LabelDeclaration_T_v4), Order = 1)]
        //[XmlElement("StlToken", typeof(StlToken_T_v4), Order = 2)]                 // missing for empty lines
        //[XmlElement("Access", typeof(Access.Access_T_v4), Order = 4)]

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
                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Items.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v3();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Items.Add(newLine);
                    break;
                case "LabelDeclaration":
                    var label = new CompileUnitCommon.LabelDeclaration_T_v4();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "StlToken":
                    var token = new StlToken_T_v4();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Access":
                    var access = new Access.Access_T_v4();
                    access.ReadXml(reader);
                    Items.Add(access);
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
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v3 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case CompileUnitCommon.LabelDeclaration_T_v4 label:
                            writer.WriteStartElement("LabelDeclaration");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StlToken_T_v4 token:
                            writer.WriteStartElement("StlToken");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Access_T_v4 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : SW.PlcBlocks.STL_v5 (SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3)
    /// </remarks>
    [Serializable]
    [XmlRoot("StlStatement", IsNullable = false)]
    public class StlStatement_T_v5 : StlStatement_T_v4, IStlStatement
    {
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3), Order = 0 | 3)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3)]
        //[XmlElement("LabelDeclaration", typeof(CompileUnitCommon.LabelDeclaration_T_v4), Order = 1)]
        //[XmlElement("StlToken", typeof(StlToken_T_v4), Order = 2)]                 // missing for empty lines
        //[XmlElement("Access", typeof(Access.Access_T_v5), Order = 4)]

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
                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Items.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v3();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Items.Add(newLine);
                    break;
                case "LabelDeclaration":
                    var label = new CompileUnitCommon.LabelDeclaration_T_v4();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "StlToken":
                    var token = new StlToken_T_v4();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Access":
                    var access = new Access.Access_T_v5();
                    access.ReadXml(reader);
                    Items.Add(access);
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
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v3 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case CompileUnitCommon.LabelDeclaration_T_v4 label:
                            writer.WriteStartElement("LabelDeclaration");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case StlToken_T_v4 token:
                            writer.WriteStartElement("StlToken");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Access_T_v5 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
