using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IExpression : IEnumerable<ObjectBase>
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Expression", IsNullable = false)]
    public class Expression_T : ObjectBase, IExpression
    {
        //[XmlElement("Access", typeof(Access_T))]
        //[XmlElement("Token", typeof(Common.Token_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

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
                case "Access":
                    var access = new Access_T();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Token":
                    var token = new Common.Token_T();
                    token.ReadXml(reader);
                    Items.Add(token);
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
            foreach (var item in Items)
            {
                switch (item)
                {
                    case Access_T access:
                        writer.WriteStartElement("Access");
                        access.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.Token_T token:
                        writer.WriteStartElement("Token");
                        token.WriteXml(writer);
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
                }
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Expression", IsNullable = false)]
    public class Expression_T_v2 : Expression_T, IExpression
    {
        //[XmlElement("Access", typeof(Access_T_v2))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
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
                case "Access":
                    var access = new Access_T_v2();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Token":
                    var token = new Common.Token_T_v2();
                    token.ReadXml(reader);
                    Items.Add(token);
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

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                {
                    switch (item)
                    {
                        case Access_T_v2 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Token_T_v2 token:
                            writer.WriteStartElement("Token");
                            token.WriteXml(writer);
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
                    }
                }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Expression", IsNullable = false)]
    public class Expression_T_v3 : Expression_T_v2, IExpression
    {
        //[XmlElement("Access", typeof(Access_T_v3))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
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
                case "Access":
                    var access = new Access_T_v3();
                    access.ReadXml(reader);
                    Items.Add(access);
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
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access_T_v3 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        default: base.WriteElements(writer); break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Expression", IsNullable = false)]
    public class Expression_T_v4 : Expression_T_v3, IExpression
    {
        //[XmlElement("Access", typeof(Access_T_v4))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]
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
                case "Access":
                    var access = new Access_T_v4();
                    access.ReadXml(reader);
                    Items.Add(access);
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
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access_T_v4 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v3 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;

                        default: base.WriteElements(writer); break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Expression", IsNullable = false)]
    public class Expression_T_v5 : Expression_T_v4, IExpression
    {
        //[XmlElement("Access", typeof(Access_T_v5))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]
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
                case "Access":
                    var access = new Access_T_v5();
                    access.ReadXml(reader);
                    Items.Add(access);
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
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access_T_v5 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;

                        default: base.WriteElements(writer); break;
                    }
        }
    }
}
