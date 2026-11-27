using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Linq;
using System.Xml;
using System.Xml.Linq;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface ILineComment_T : IEnumerable<ObjectBase>, IComment
    {
        /// <summary>
        /// For NumBLs in STL. NumBLs is the count of the blank spaces before the actual text in the LineComment.
        /// This is informative.
        /// </summary>
        IIntegerAttribute IntegerAttribute { get; set; }
        bool Inserted { get; set; }
    }

    public interface ILineComment_T_v2 : ILineComment_T
    {
        bool NoClosingBracket { get; set; }
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LineComment", IsNullable = false)]
    public class LineComment_T : Comment_G, ILineComment_T
    {
        /// <summary>
        /// For NumBLs in STL. NumBLs is the count of the blank spaces before the actual text in the LineComment.
        /// This is informative.
        /// </summary>
        public IIntegerAttribute IntegerAttribute { get; set; }

        /// <summary>
        /// Denotes if the comment is at the end of the line (using //) or inside the line (using /* */)
        /// </summary>
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Inserted { get; set; } = false;

        /// <summary>
        /// the value of the comment
        /// </summary>
        [XmlElement("Text", typeof(Text_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        public IEnumerator<ObjectBase> GetEnumerator()
        {
            if (Items is null) yield break;
            foreach (var item in Items)
            {
                yield return item;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Inserted):
                    Inserted = reader.ReadContentAsBoolean();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new IntegerAttribute_T();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;
                case "Text":
                    var text = new Text_T();
                    text.ReadXml(reader);
                    Items.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Inserted), Inserted.ToString().ToLower());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var text in Items.OfType<Text_T>())
            {
                text.WriteXml(writer);
            }

            if (IntegerAttribute is IntegerAttribute_T intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LineComment", IsNullable = false)]
    public class LineComment_T_v2 : LineComment_T, ILineComment_T_v2
    {
        [XmlAttribute]
        [DefaultValue(false)]
        public bool NoClosingBracket { get; set; } = false;

        [XmlAttribute]
        public int? UId { get; set; } = null;

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Inserted):
                    Inserted = reader.ReadContentAsBoolean();
                    break;
                case nameof(NoClosingBracket):
                    NoClosingBracket = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;
                case "Text":
                    var text = new Text_T_v2();
                    text.ReadXml(reader);
                    Items.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Inserted), Inserted.ToString().ToLower());
            writer.WriteAttributeString(nameof(NoClosingBracket), NoClosingBracket.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var text in Items.OfType<Text_T_v2>())
            {
                text.WriteXml(writer);
            }

            if (IntegerAttribute is IntegerAttribute_T_v2 intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
        }
    }

    /// <remarks>
    /// <list type="bullet">
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("LineComment", IsNullable = false)]
    public class LineComment_T_v3 : LineComment_T_v2, ILineComment_T_v2
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Inserted):
                    Inserted = reader.ReadContentAsBoolean();
                    break;
                case nameof(NoClosingBracket):
                    NoClosingBracket = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;
                case "Text":
                    var text = new Text_T_v2();
                    text.ReadXml(reader);
                    Items.Add(text);
                    break;
                case "Comment":
                    var comment = new Comment_T_v2();
                    comment.ReadXml(reader);
                    Items.Add(comment);
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Inserted), Inserted.ToString().ToLower());
            writer.WriteAttributeString(nameof(NoClosingBracket), NoClosingBracket.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var item in Items)
            {
                switch (item)
                {
                    case Text_T_v2 text:
                        text.WriteXml(writer);
                        break;
                    case Comment_T_v2 comment:
                        comment.WriteXml(writer);
                        break;
                }
            }

            if (IntegerAttribute is IntegerAttribute_T_v2 intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
        }
    }
}
