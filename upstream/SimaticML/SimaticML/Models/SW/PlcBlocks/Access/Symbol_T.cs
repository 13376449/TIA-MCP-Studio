using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface ISymbol : IEnumerable<ObjectBase>
    {
        int? UId { get; set; }
        Scope_TE? Scope { get; set; }
    }

    /// <remarks>
    /// Schema :
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Symbol", IsNullable = false)]
    public class Symbol_T : ObjectBase, ISymbol
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Component", typeof(Component_T))]
        //[XmlElement("Token", typeof(Common.Token_T))]                           // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
        //[XmlElement("Comment", typeof(Common.Comment_T))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T))]
        //[XmlElement("Address", typeof(Address_T))]                              // additional address for a symbol. it is informative
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        /// <summary>
        /// Not allowed in STL
        /// </summary>
        [XmlAttribute]
        public int? UId { get; set; } = null;

        [XmlAttribute]
        public Scope_TE? Scope { get; set; } = null;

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
                case nameof(Scope):
                    Enum.TryParse<Scope_TE>(reader.ReadContentAsString(), out var scope);
                    Scope = scope;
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
                case "AbsoluteOffset":
                    var absoluteOffset = new AbsoluteOffset_T();
                    absoluteOffset.ReadXml(reader);
                    Items.Add(absoluteOffset);
                    break;
                case "Component":
                    var component = new Component_T();
                    component.ReadXml(reader);
                    Items.Add(component);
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
                case "Address":
                    var address = new Address_T();
                    address.ReadXml(reader);
                    Items.Add(address);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if (Scope != null)
                writer.WriteAttributeString(nameof(Scope), Scope.ToString());

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case AbsoluteOffset_T absoluteOffset:
                            writer.WriteStartElement("AbsoluteOffset");
                            absoluteOffset.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Component_T component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
                        case Address_T address:
                            writer.WriteStartElement("Address");
                            address.WriteXml(writer);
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
    [XmlRoot("Symbol", IsNullable = false)]
    public class Symbol_T_v2 : Symbol_T, ISymbol
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Access", typeof(Access_T_v2))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Component", typeof(Component_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.

        [XmlAttribute]
        public new Scope_TE_v2 Scope { get; set; }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Scope):
                    Enum.TryParse<Scope_TE_v2>(reader.ReadContentAsString(), out var scope);
                    Scope = scope;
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
                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Items.Add(address);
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
                case "Component":
                    var component = new Component_T_v2();
                    component.ReadXml(reader);
                    Items.Add(component);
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

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case AbsoluteOffset_T absoluteOffset:
                            writer.WriteStartElement("AbsoluteOffset");
                            absoluteOffset.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v2 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Address_T_v2 address:
                            writer.WriteStartElement("Address");
                            address.WriteXml(writer);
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
                        case Component_T_v2 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
    [XmlRoot("Symbol", IsNullable = false)]
    public class Symbol_T_v3 : Symbol_T_v2, IReference_T
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Access", typeof(Access_T_v3))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Component", typeof(Component_T_v3))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.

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
            
                case "Component":
                    var component = new Component_T_v3();
                    component.ReadXml(reader);
                    Items.Add(component);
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
                        case AbsoluteOffset_T absoluteOffset:
                            writer.WriteStartElement("AbsoluteOffset");
                            absoluteOffset.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access_T_v3 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Address_T_v2 address:
                            writer.WriteStartElement("Address");
                            address.WriteXml(writer);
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
                        case Component_T_v3 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
    [XmlRoot("Symbol", IsNullable = false)]
    public class Symbol_T_v4 : Symbol_T_v3, IReference_T
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Access", typeof(Access_T_v4))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Component", typeof(Component_T_v4))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.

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
                case "Component":
                    var component = new Component_T_v4();
                    component.ReadXml(reader);
                    Items.Add(component);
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
                        case AbsoluteOffset_T absoluteOffset:
                            writer.WriteStartElement("AbsoluteOffset");
                            absoluteOffset.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                        case Access_T_v4 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Address_T_v2 address:
                            writer.WriteStartElement("Address");
                            address.WriteXml(writer);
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
                        case Component_T_v4 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
    [XmlRoot("Symbol", IsNullable = false)]
    public class Symbol_T_v5 : Symbol_T_v4, IReference_T
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Access", typeof(Access_T_v5))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Component", typeof(Component_T_v5))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.

        [XmlAttribute]
        public new Scope_TE_v5 Scope { get; set; }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Scope):
                    Enum.TryParse<Scope_TE_v5>(reader.ReadContentAsString(), out var scope);
                    Scope = scope;
                    break;

                default: base.ReadAttributes(reader); break;
            }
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
                case "Component":
                    var component = new Component_T_v5();
                    component.ReadXml(reader);
                    Items.Add(component);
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
                        case AbsoluteOffset_T absoluteOffset:
                            writer.WriteStartAttribute("AbsoluteOffset");
                            absoluteOffset.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Access_T_v5 access:
                            writer.WriteStartAttribute("Access");
                            access.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Address_T_v2 address:
                            writer.WriteStartAttribute("Address"); 
                            address.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Common.Blank_T blank:
                            writer.WriteStartAttribute("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartAttribute("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Component_T_v5 component:
                            writer.WriteStartAttribute("Component");
                            component.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Common.LineComment_T_v3 lineComment:
                            writer.WriteStartAttribute("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartAttribute("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                        case Common.Token_T_v2 token:
                            writer.WriteStartAttribute("Token");
                            token.WriteXml(writer);
                            writer.WriteEndAttribute();
                            break;
                    }
        }
    }
}
