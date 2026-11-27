using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IComment_T : IEnumerable<IMultiLanguageText>, IComment
    {
        /// <summary>
        /// Denotes if the comment is at the end of the line (using //) or inside the line (using /* */)
        /// </summary>
        bool Inserted { get; set; }

        /// <summary>
        /// Exported only with ReadOnly option, ignored during import.
        /// </summary>
        bool Informative { get; set; }

        /// <summary>
        /// For NumBLs. NumBLs is the count of the blank spaces before the actual text in the Comment.
        /// This is informative.
        /// </summary>
        IIntegerAttribute IntegerAttribute { get; set; }
    }

    public interface IComment_T_v2 : IComment_T
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Comment", IsNullable = false)]
    public class Comment_T : Comment_G, IComment_T
    {
        /// <summary>
        /// Denotes if the comment is at the end of the line (using //) or inside the line (using /* */)
        /// </summary>
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Inserted { get; set; } = false;

        /// <summary>
        /// Exported only with ReadOnly option, ignored during import.
        /// </summary>
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        /// <summary>
        /// For NumBLs. NumBLs is the count of the blank spaces before the actual text in the Comment.
        /// This is informative.
        /// </summary>
        public IIntegerAttribute IntegerAttribute { get; set; }

        [XmlElement("MultiLanguageText")]
        protected internal List<IMultiLanguageText> MultiLanguageTexts { get; set; }
        public IMultiLanguageText this[int key] { get => MultiLanguageTexts[key]; set => MultiLanguageTexts[key] = value; }

        public IEnumerator<IMultiLanguageText> GetEnumerator()
        {
            if (MultiLanguageTexts is null) yield break;
            foreach (var text in MultiLanguageTexts)
            {
                yield return text;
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
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "MultiLanguageText":
                    MultiLanguageText_T text = new MultiLanguageText_T();
                    text.ReadXml(reader);
                    MultiLanguageTexts.Add(text);
                    break;
                case nameof(IntegerAttribute):
                    var integerAttribute = new IntegerAttribute_T();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Inserted), Inserted.ToString().ToLower());
            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var text in MultiLanguageTexts.OfType<MultiLanguageText_T>())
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
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Comment", IsNullable = false)]
    public class Comment_T_v2 : Comment_T, IComment_T_v2
    {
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
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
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
                case "MultiLanguageText":
                    MultiLanguageText_T_v2 num = new MultiLanguageText_T_v2();
                    num.ReadXml(reader);
                    MultiLanguageTexts.Add(num);
                    break;
                case nameof(IntegerAttribute):
                    var integerAttribute = new IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Inserted), Inserted.ToString().ToLower());
            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            foreach (var text in MultiLanguageTexts.OfType<MultiLanguageText_T_v2>())
            {
                text.WriteXml(writer);
            }

            if (IntegerAttribute is IntegerAttribute_T_v2 intAttribute)
            {
                intAttribute.WriteXml(writer);
            }
        }
    }
}
