using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IParameter : IEnumerable<ObjectBase>
    {
        string Name { get; set; }
        Common.SectionName_TE? Section { get; set; }
        string Type { get; set; }
        string TemplateReference { get; set; }
    }

    public interface IParameter_v2 : IParameter
    {
        Common.IIntegerAttribute_v2 IntegerAttribute { get; set; }
        Common.IStringAttribute_v2 StringAttribute { get; set; }
        bool Informative { get; set; }
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Parameter", IsNullable = false)]
    public class Parameter_T : ObjectBase, IParameter
    {
        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public Common.SectionName_TE? Section { get; set; } = null;

        [XmlAttribute]
        public string Type { get; set; }

        [XmlAttribute]
        public string TemplateReference { get; set; }

        //[XmlElement("IntegerAttribute" , typeof(Common.IntegerAttribute_T), Order = 0)]                // for NumBLs. NumBLs is informative
        //[XmlElement("StringAttribute", typeof(Common.StringAttribute_T), Order = 1)]                   // for InterfaceFlags. InterfaceFlags is informative. The type of the value should be InterfaceFlags_TP. The default value is "S7_Visible"
        //[XmlElement("Comment", typeof(Common.Comment_T), Order = 2 | 4)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T), Order = 2 | 4)]
        //[XmlElement("Access", typeof(Access_T), Order = 3)]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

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
                case nameof(Section):
                    Enum.TryParse<Common.SectionName_TE>(reader.ReadContentAsString(), out var section);
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Type):
                    Type = reader.ReadContentAsString();
                    break;
                case nameof(TemplateReference):
                    TemplateReference = reader.ReadContentAsString();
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
                case "StringAttribute":
                    var stringAttribute = new Common.StringAttribute_T();
                    stringAttribute.ReadXml(reader);
                    Items.Add(stringAttribute);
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
                case "Access":
                    var access = new Access_T();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (Section != null)
                writer.WriteAttributeString(nameof(Section), Section.ToString());

            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Type), Type);
            writer.WriteAttributeString(nameof(TemplateReference), TemplateReference);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.IntegerAttribute_T_v2 intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.StringAttribute_T_v2 strAttr:
                            writer.WriteStartElement("StringAttribute");
                            strAttr.WriteXml(writer);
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
                        case Access_T access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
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
    [XmlRoot("Parameter", IsNullable = false)]
    public class Parameter_T_v2 : Parameter_T, IParameter_v2
    {
        /// <summary>
        /// for NumBLs. NumBLs is informative
        /// </summary>
        [XmlElement]
        public Common.IIntegerAttribute_v2 IntegerAttribute { get; set; }

        /// <summary>
        /// for InterfaceFlags. InterfaceFlags is informative
        /// The type of the value should be InterfaceFlags_TP
        /// The default value is "S7_Visible"
        /// </summary>
        [XmlElement]
        public Common.IStringAttribute_v2 StringAttribute { get; set; }

        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Access", typeof(Access_T_v2))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        [XmlAttribute]
        public int? UId { get; set; } = null;

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Informative):
                    Informative = reader.ReadContentAsBoolean();
                    break;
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
                case "IntegerAttribute":
                    var integerAttribute = new Common.IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;
                case "StringAttribute":
                    var stringAttribute = new Common.StringAttribute_T_v2();
                    stringAttribute.ReadXml(reader);
                    StringAttribute = stringAttribute;
                    break;
                case "BooleanAttribute":
                    var booleanAttribute = new Common.BooleanAttribute_T_v2();
                    booleanAttribute.ReadXml(reader);
                    Items.Add(booleanAttribute);
                    break;
                case "Access":
                    var access = new Access_T_v2();
                    access.ReadXml(reader);
                    Items.Add(access);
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
            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());

            if (UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());

            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (StringAttribute is Common.StringAttribute_T_v2 stringAttr)
            {
                writer.WriteStartElement("StringAttribute");
                stringAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Items?.Count > 0) 
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v2 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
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
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Parameter", IsNullable = false)]
    public class Parameter_T_v3 : Parameter_T_v2, IParameter_v2
    {
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Access", typeof(Access_T_v3))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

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
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (StringAttribute is Common.StringAttribute_T_v2 stringAttr)
            {
                writer.WriteStartElement("StringAttribute");
                stringAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v3 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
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
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Parameter", IsNullable = false)]
    public class Parameter_T_v4 : Parameter_T_v3, IParameter_v2
    {
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Access", typeof(Access_T_v4))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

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
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (StringAttribute is Common.StringAttribute_T_v2 stringAttr)
            {
                writer.WriteStartElement("StringAttribute");
                stringAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v4 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Parameter", IsNullable = false)]
    public class Parameter_T_v5 : Parameter_T_v4, IParameter_v2
    {
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Access", typeof(Access_T_v5))]
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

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
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (StringAttribute is Common.StringAttribute_T_v2 stringAttr)
            {
                writer.WriteStartElement("StringAttribute");
                stringAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v5 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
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
