using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Security.Cryptography;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;
using SimaticML.SW.PlcBlocks.Access;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IComponent : IEnumerable<ObjectBase>
    {
        string Name { get; set; }
        string SliceAccessModifier { get; set; }
        string SimpleAccessModifier { get; set; }
    }

    public interface IComponent_v2 : IComponent
    {
        AccessModifier_TE AccessModifier { get; set; }
        int? UId { get; set; }
    }

    /// <summary>
    /// For the indices of an array
    /// </summary>

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Component", IsNullable = false)]
    public class Component_T : ObjectBase, IComponent
    {
        //[XmlElement("Access", typeof(Access_T))]                                 // For the indices of an array
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        [DefaultValue("undef")]
        public string SliceAccessModifier { get; set; } = "undef";

        [XmlAttribute]
        [DefaultValue("None")]
        public string SimpleAccessModifier { get; set; } = "None";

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
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(SliceAccessModifier):
                    SliceAccessModifier = reader.ReadContentAsString();
                    break;
                case nameof(SimpleAccessModifier):
                    SimpleAccessModifier = reader.ReadContentAsString();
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(SliceAccessModifier), SliceAccessModifier);
            writer.WriteAttributeString(nameof(SimpleAccessModifier), SimpleAccessModifier);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access_T access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <summary>
    /// For the indices of an array
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Component", IsNullable = false)]
    public class Component_T_v2 : Component_T, IComponent_v2
    {
        //[XmlElement("Access", typeof(Access_T_v2))]                                 // For the indices of an array
        //[XmlElement("Blank", typeof(Common.Blank_T))]                               // SCL
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]                        // SCL
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]                // SCL
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]                           // SCL
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                            // SCL

        /// <summary>
        /// If component has child AccessModifier is Array else AccessModifier is None
        /// </summary>
        [XmlAttribute]
        [DefaultValue(AccessModifier_TE.None)]
        public AccessModifier_TE AccessModifier { get; set; } = AccessModifier_TE.None;

        [XmlAttribute]
        public int? UId { get; set; }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(AccessModifier):
                    Enum.TryParse<AccessModifier_TE>(reader.ReadContentAsString(), out var accessModifier);
                    AccessModifier = accessModifier;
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
                case "BooleanAttribute":
                    var booleanAttribute = new Common.BooleanAttribute_T_v2();
                    booleanAttribute.ReadXml(reader);
                    Items.Add(booleanAttribute);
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

            writer.WriteAttributeString(nameof(AccessModifier), AccessModifier.ToString());
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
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
                        case Common.BooleanAttribute_T_v2 boolAttr:
                            writer.WriteStartElement("BooleanAttribute");
                            boolAttr.WriteXml(writer);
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

    /// <summary>
    /// For the indices of an array
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Component", IsNullable = false)]
    public class Component_T_v3 : Component_T_v2, IComponent_v2
    {
        //[XmlElement("Access", typeof(Access_T_v3))]                                 // For the indices of an array
        //[XmlElement("Blank", typeof(Common.Blank_T))]                               // SCL
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]                        // SCL
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]                // SCL
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]                           // SCL
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                            // SCL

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
            if (Items?.Count > 0)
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

    /// <summary>
    /// For the indices of an array
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Component", IsNullable = false)]
    public class Component_T_v4 : Component_T_v3, IComponent_v2
    {
        //[XmlElement("Access", typeof(Access_T_v4))]                                 // For the indices of an array
        //[XmlElement("Blank", typeof(Common.Blank_T))]                               // SCL
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]                        // SCL
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]                // SCL
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]                           // SCL
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                            // SCL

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

                        default: base.WriteElements(writer); break;
                    }
        }
    }

    /// <summary>
    /// For the indices of an array
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Component", IsNullable = false)]
    public class Component_T_v5 : Component_T_v4, IComponent_v2
    {
        //[XmlElement("Access", typeof(Access_T_v5))]                                 // For the indices of an array
        //[XmlElement("Blank", typeof(Common.Blank_T))]                               // SCL
        //[XmlElement("BooleanAttribute", typeof(Common.BooleanAttribute_T_v2))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]                        // SCL
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]                // SCL
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]                           // SCL
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                            // SCL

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
