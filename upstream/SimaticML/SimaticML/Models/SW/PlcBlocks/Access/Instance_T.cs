using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IInstance : IEnumerable<ObjectBase>
    {
        Scope_TE Scope { get; set; }
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instance", IsNullable=false)]
    public class Instance_T : ObjectBase, IInstance
    {
        [XmlAttribute]
        public Scope_TE Scope { get; set; }

        /// <summary>
        /// Not allowed in STL
        /// </summary>
        [XmlAttribute]
        public int? UId { get; set; } = null;

        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Component", typeof(Component_T))]
        //[XmlElement("Token", typeof(Common.Token_T))]                           // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
        //[XmlElement("Comment", typeof(Common.Comment_T))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T))]
        //[XmlElement("Address", typeof(Address_T))]                              // additional address for a symbol. it is informative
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
            writer.WriteAttributeString(nameof(Scope), Scope.ToString());

            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString().ToLower());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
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
    [XmlRoot("Instance", IsNullable = false)]
    public class Instance_T_v2 : Instance_T, IInstance
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Component", typeof(Component_T_v2))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]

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
                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Items.Add(address);
                    break;
                case "Component":
                    var component = new Component_T_v2();
                    component.ReadXml(reader);
                    Items.Add(component);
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
                    switch (item)
                    {
                        case Address_T_v2 address:
                            writer.WriteStartElement("Address");
                            address.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                        case Component_T_v2 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instance", IsNullable = false)]
    public class Instance_T_v3 : Instance_T_v2, IInstance
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Component", typeof(Component_T_v3))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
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
                        case Component_T_v3 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
    [XmlRoot("Instance", IsNullable = false)]
    public class Instance_T_v4 : Instance_T_v3, IInstance
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Component", typeof(Component_T_v4))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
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
                case "Component":
                    var component = new Component_T_v4();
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
                        case Component_T_v4 component:
                            writer.WriteStartElement("Component");
                            component.WriteXml(writer);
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
    [XmlRoot("Instance", IsNullable = false)]
    public class Instance_T_v5 : Instance_T_v4, IInstance
    {
        //[XmlElement("AbsoluteOffset", typeof(AbsoluteOffset_T))]
        //[XmlElement("Address", typeof(Address_T_v2))]                           // additional address for a symbol. it is informative
        //[XmlElement("Component", typeof(Component_T_v5))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]                        // the DOT; only if separated. Not in Graph ActionList, not in LAD/FBD.
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]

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
            foreach (var item in Items)
                switch (item)
                {
                    case Component_T_v5 component:
                        writer.WriteStartElement("Component");
                        component.WriteXml(writer);
                        writer.WriteEndElement();
                        break;

                    default: base.WriteElements(writer); break;
                }
        }
    }
}
