using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.CompileUnitCommon
{
    public interface ILabelDeclaration : IEnumerable<ObjectBase>
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.CompileUnitCommon => SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LabelDeclaration", IsNullable = false)]
    public class LabelDeclaration_T : ObjectBase, ILabelDeclaration
    {
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T), Order = 0)]             // for NumBLs. NumBLs is informative
        //[XmlElement("Label", typeof(Access.Label_T), Order = 1)]
        //[XmlElement("Comment", typeof(Common.Comment_T), Order = 2 | 4)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T), Order = 2 | 4)]
        //[XmlElement("Token", typeof(Common.Token_T), Order = 3)]     // the COLON; only if separated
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
                case "IntegerAttribute":
                    var integerAttribute = new Common.IntegerAttribute_T();
                    integerAttribute.ReadXml(reader);
                    Items.Add(integerAttribute);
                    break;
                case "Label":
                    var label = new Access.Label_T();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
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
                case "Token":
                    var token = new Common.Token_T();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.IntegerAttribute_T intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                        case Access.Label_T label:
                            writer.WriteStartElement("Label");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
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
                        case Common.Token_T token:
                            writer.WriteStartElement("Token");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.CompileUnitCommon_v2 => SW.PlcBlocks.Access_v2 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.CompileUnitCommon_v3 => SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LabelDeclaration", IsNullable = false)]
    public class LabelDeclaration_T_v2 : LabelDeclaration_T, ILabelDeclaration
    {
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2), Order = 0)]     // for NumBLs. NumBLs is informative
        //[XmlElement("Label", typeof(Access.Label_T_v2), Order = 1)]
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 2 | 4)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 2 | 4)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 2 | 4)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 2 | 4)]
        //[XmlElement("Token", typeof(Common.Token_T_v2), Order = 3)]           // the COLON; only if separated
        //protected internal new Object_G[] Items { get; set; }
        //public new Object_G this[int key] { get => Items[key]; set => Items[key] = value; }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "IntegerAttribute":
                    var integerAttribute = new Common.IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    Items.Add(integerAttribute);
                    break;
                case "Label":
                    var label = new Access.Label_T_v2();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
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
                case "Token":
                    var token = new Common.Token_T_v2();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.IntegerAttribute_T_v2 intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Label_T_v2 label:
                            writer.WriteStartElement("Label");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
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
                        case Common.Token_T_v2 token:
                            writer.WriteStartElement("Token");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.CompileUnitCommon_v4 => SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.CompileUnitCommon_v5 => SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LabelDeclaration", IsNullable = false)]
    public class LabelDeclaration_T_v4 : LabelDeclaration_T_v2, ILabelDeclaration
    {
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2), Order = 0)]     // for NumBLs. NumBLs is informative
        //[XmlElement("Label", typeof(Access.Label_T_v4), Order = 1)]
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 2 | 4)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 2 | 4)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3), Order = 2 | 4)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 2 | 4)]
        //[XmlElement("Token", typeof(Common.Token_T_v2), Order = 3)]           // the COLON; only if separated
        //protected internal new Object_G[] Items { get; set; }
        //public new Object_G this[int key] { get => Items[key]; set => Items[key] = value; }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Label":
                    var label = new Access.Label_T_v4();
                    label.ReadXml(reader);
                    Items.Add(label);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v3();
                    lineComment.ReadXml(reader);
                    Items.Add(lineComment);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.IntegerAttribute_T_v2 intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Label_T_v4 label:
                            writer.WriteStartElement("Label");
                            label.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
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
                        case Common.Token_T_v2 token:
                            writer.WriteStartElement("Token");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
