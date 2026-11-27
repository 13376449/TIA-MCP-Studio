using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface ICallInfo : IEnumerable<ObjectBase>
    {
        string Name { get; set; }
        BlockType_TE BlockType { get; set; }
    }

    public interface ICallInfo_v2 : ICallInfo
    {
        int? UId { get; set; }
    }

    /// <summary>
    /// Not for LAD/FBD.
    /// </summary>

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("CallInfo", IsNullable = false)]
    public class CallInfo_T : ObjectBase, ICallInfo
    {
        //[XmlElement(Order = 0)]
        //public IntegerAttribute_T IntegerAttribute { get; set; }

        //[XmlElement(Order = 1)]
        //public DateAttribute_T DateAttribute { get; set; }

        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T), Order = 0)]
        //[XmlElement("Comment", typeof(Common.Comment_T), Order = 2 | 4)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T), Order = 2 | 4)]
        //[XmlElement("DateAttribute", typeof(Common.DateAttribute_T), Order = 1)]
        //[XmlElement("Token", typeof(Common.Token_T), Order = 3)]
        //[XmlElement("Instance", typeof(Instance_T), Order = 5)]
        //[XmlElement("Parameter", typeof(Parameter_T), Order = 6)]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        //[XmlElement(Order = 3)]
        //public Token_T Token { get; set; }

        //[XmlElement("Comment", typeof(Comment), Order = 4)]
        //[XmlElement("LineComment", typeof(LineComment_T), Order = 4)]
        //public object[] Items1 { get; set; }

        //[XmlElement(Order = 5)]
        //public Instance_T Instance { get; set; }

        //[XmlElement("Parameter", Order = 6)]
        //public Parameter_T[] Parameter { get; set; }

        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public BlockType_TE BlockType { get; set; }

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
                case nameof(BlockType):
                    Enum.TryParse<BlockType_TE>(reader.ReadContentAsString(), out var blockType);
                    BlockType = blockType;
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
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
                case "DateAttribute":
                    var dateAttribute = new Common.DateAttribute_T();
                    dateAttribute.ReadXml(reader);
                    Items.Add(dateAttribute);
                    break;
                case "Token":
                    var token = new Common.Token_T();
                    token.ReadXml(reader);
                    Items.Add(token);
                    break;
                case "Instance":
                    var instance = new Instance_T();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case "Parameter":
                    var parameter = new Parameter_T();
                    parameter.ReadXml(reader);
                    Items.Add(parameter);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(BlockType), BlockType.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Common.IntegerAttribute_T intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer); 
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
                        case Common.DateAttribute_T dateAttr:
                            writer.WriteStartElement("DateAttribute");
                            dateAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Token_T token:
                            writer.WriteStartElement("Token");
                            token.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Instance_T instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parameter_T parameter:
                            writer.WriteStartElement("Parameter");
                            parameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <summary>
    /// Not for LAD/FBD.
    /// </summary>
    /// <remarks>
    /// Schema :
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("CallInfo", IsNullable = false)]
    public class CallInfo_T_v2 : CallInfo_T, ICallInfo_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("DateAttribute", typeof(Common.DateAttribute_T_v2), Order = 0)]                // for ParameterModifiedTS. ParameterModifiedTS is informative
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2), Order = 0)]          // for BlockNumber. BlockNumber is informative.
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("Token", typeof(Common.Token_T_v2), Order = 0 | 2 | 5 | 8)]
        //[XmlElement("Instance", typeof(Instance_T_v2), Order = 1)]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T), Order = 4)]
        //[XmlElement("Parameter", typeof(Parameter_T_v2), Order = 7)]
        //protected internal new Object_G[] Items { get; set; }
        //public new Object_G this[int key] { get => Items[key]; set => Items[key] = value; }

        //[XmlElement(Order = 1)]
        //public Instance_T Instance { get; set; }

        //[XmlElement("Token", Order = 2)]
        //public Token_T[] Token { get; set; }

        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 3)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 3)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 3)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 3)]
        //public object[] Items1 { get; set; }

        //[XmlElement("NamelessParameter", Order = 4)]
        //public NamelessParameter_T[] NamelessParameter {  get; set; }

        //[XmlElement("Token", Order = 5)]
        //public Token_T[] Token1 { get; set; }

        //[XmlElement("Blank", typeof(Blank_T), Order = 6)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 6)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 6)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 6)]
        //public object[] Items2 { get; set; }

        //[XmlElement("Parameter", Order = 7)]
        //public Parameter_T[] Parameter { get; set; }

        //[XmlElement("Token", Order = 8)]
        //public Token_T[] Token2 { get; set; }

        //[XmlElement("Blank", typeof(Blank_T), Order = 9)]
        //[XmlElement("Comment", typeof(Comment_T), Order = 9)]
        //[XmlElement("LineComment", typeof(LineComment_T), Order = 9)]
        //[XmlElement("NewLine", typeof(NewLine_T), Order = 9)]
        //public object[] Items3 { get; set; }

        [XmlAttribute]
        public int? UId { get; set; } = null;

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
                case "DateAttribute":
                    var dateAttribute = new Common.DateAttribute_T_v2();
                    dateAttribute.ReadXml(reader);
                    Items.Add(dateAttribute);
                    break;
                case "IntegerAttribute":
                    var integerAttribute = new Common.IntegerAttribute_T_v2();
                    integerAttribute.ReadXml(reader);
                    Items.Add(integerAttribute);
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
                case "Instance":
                    var instance = new Instance_T_v2();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case "NamelessParameter":
                    var namelessParameter = new NamelessParameter_T();
                    namelessParameter.ReadXml(reader);
                    Items.Add(namelessParameter);
                    break;
                case "Parameter":
                    var parameter = new Parameter_T_v2();
                    parameter.ReadXml(reader);
                    Items.Add(parameter);
                    break;

                default: reader.Skip(); break;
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
            if(Items?.Count > 0)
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
                        case Common.DateAttribute_T_v2 dateAttr:
                            writer.WriteStartElement("DateAttribute");
                            dateAttr.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.IntegerAttribute_T_v2 intAttr:
                            writer.WriteStartElement("IntegerAttribute");
                            intAttr.WriteXml(writer);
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
                        case Instance_T_v2 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case NamelessParameter_T namelessParameter:
                            writer.WriteStartElement("NamelessParameter");
                            namelessParameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parameter_T_v2 parameter:
                            writer.WriteStartElement("Parameter");
                            parameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <summary>
    /// Not for LAD/FBD.
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("CallInfo", IsNullable = false)]
    public class CallInfo_T_v3 : CallInfo_T_v2, ICallInfo_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("DateAttribute", typeof(Common.DateAttribute_T_v2))]                // for ParameterModifiedTS. ParameterModifiedTS is informative
        //[XmlElement("Instance", typeof(Instance_T_v3))]
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2))]          // for BlockNumber. BlockNumber is informative.
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v3))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                default: base.ReadAttributes(reader); break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Instance":
                    var instance = new Instance_T_v3();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case "NamelessParameter":
                    var namelessParameter = new NamelessParameter_T_v3();
                    namelessParameter.ReadXml(reader);
                    Items.Add(namelessParameter);
                    break;
                case "Parameter":
                    var parameter = new Parameter_T_v3();
                    parameter.ReadXml(reader);
                    Items.Add(parameter);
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
                        case Instance_T_v3 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                        case NamelessParameter_T_v3 namelessParameter:
                            writer.WriteStartElement("NamelessParameter");
                            namelessParameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parameter_T_v3 parameter:
                            writer.WriteStartElement("Parameter");
                            parameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        default: base.WriteElements(writer); break;
                    }
        }
    }

    /// <summary>
    /// Not for LAD/FBD.
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("CallInfo", IsNullable = false)]
    public class CallInfo_T_v4 : CallInfo_T_v3, ICallInfo_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("DateAttribute", typeof(Common.DateAttribute_T_v2))]                // for ParameterModifiedTS. ParameterModifiedTS is informative
        //[XmlElement("Instance", typeof(Instance_T_v4))]
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2))]          // for BlockNumber. BlockNumber is informative.
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v4))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v4))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                default: base.ReadAttributes(reader); break;
            }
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
                case "Instance":
                    var instance = new Instance_T_v4();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case "NamelessParameter":
                    var namelessParameter = new NamelessParameter_T_v4();
                    namelessParameter.ReadXml(reader);
                    Items.Add(namelessParameter);
                    break;
                case "Parameter":
                    var parameter = new Parameter_T_v4();
                    parameter.ReadXml(reader);
                    Items.Add(parameter);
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
                        case Common.LineComment_T_v3 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                        case Instance_T_v4 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case NamelessParameter_T_v4 namelessParameter:
                            writer.WriteStartElement("NamelessParameter");
                            namelessParameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parameter_T_v4 parameter:
                            writer.WriteStartElement("Parameter");
                            parameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        default: base.WriteElements(writer); break;
                    }
        }
    }

    /// <summary>
    /// Not for LAD/FBD.
    /// </summary>
    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("CallInfo", IsNullable = false)]
    public class CallInfo_T_v5 : CallInfo_T_v4, ICallInfo_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("DateAttribute", typeof(Common.DateAttribute_T_v2))]                // for ParameterModifiedTS. ParameterModifiedTS is informative
        //[XmlElement("Instance", typeof(Instance_T_v5))]
        //[XmlElement("IntegerAttribute", typeof(Common.IntegerAttribute_T_v2))]          // for BlockNumber. BlockNumber is informative.
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v5))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v5))]
        //[XmlElement("Token", typeof(Common.Token_T_v2))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                default: base.ReadAttributes(reader); break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Instance":
                    var instance = new Instance_T_v5();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case "NamelessParameter":
                    var namelessParameter = new NamelessParameter_T_v5();
                    namelessParameter.ReadXml(reader);
                    Items.Add(namelessParameter);
                    break;
                case "Parameter":
                    var parameter = new Parameter_T_v5();
                    parameter.ReadXml(reader);
                    Items.Add(parameter);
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
                        case Instance_T_v5 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case NamelessParameter_T_v5 namelessParameter:
                            writer.WriteStartElement("NamelessParameter");
                            namelessParameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parameter_T_v5 parameter:
                            writer.WriteStartElement("Parameter");
                            parameter.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
