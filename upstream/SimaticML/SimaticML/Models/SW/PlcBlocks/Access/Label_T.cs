using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface ILabel
    {
        string Name { get; set; }
    }

    public interface ILabel_v2 : ILabel, IEnumerable<ObjectBase>
    {
        Common.IBooleanAttribute_v2 BooleanAttribute { get; set; }
        Common.IToken Token { get; set; }
        int? UId { get; set; }
    }

    /// <summary>SCL only</summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Label", IsNullable = false)]
    public class Label_T : ObjectBase, ILabel
    {
        [XmlAttribute]
        public string Name { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch(reader.Name)
            {
                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
    }

    /// <summary>SCL only</summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Label", IsNullable = false)]
    public class Label_T_v2 : Label_T, ILabel_v2
    {
        public Common.IBooleanAttribute_v2 BooleanAttribute { get; set; }

        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        protected internal List<Common.Comment_G> Items { get; set; }
        public Common.Comment_G this[int key] { get => Items[key]; set => Items[key] = value; }

        public Common.IToken Token { get; set; }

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

                default: base.ReadAttributes(reader); break;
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

                case "Token":
                    var token = new Common.Token_T_v2();
                    token.ReadXml(reader);
                    Token = token;
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Token is Common.Token_T_v2 token)
            {
                writer.WriteStartElement("Token");
                token.WriteXml(writer);
                writer.WriteEndElement();
            }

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
                }
        }
    }

    /// <summary>SCL only</summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Label", IsNullable = false)]
    public class Label_T_v4 : Label_T_v2, ILabel_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
        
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
            if (Token is Common.Token_T_v2 token)
            {
                writer.WriteStartElement("Token");
                token.WriteXml(writer);
                writer.WriteEndElement();
            }

            foreach (var item in Items)
                switch (item)
                {
                    case Common.LineComment_T_v3 lineComment:
                        writer.WriteStartElement("LineComment");
                        lineComment.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    default: base.WriteElements(writer); break;
                }
        }
    }
}
