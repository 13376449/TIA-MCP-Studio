using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IInstruction : IEnumerable<ObjectBase>
    {
        string Name { get; set; }
        string Version { get; set; }
    }

    public interface IInstruction_v2 : IInstruction
    {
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
    [XmlRoot("Instruction", Namespace = "", IsNullable = false)]
    public class Instruction_T : ObjectBase, IInstruction
    {
        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public string Version { get; set; }

        //[XmlElement("Comment", typeof(Common.Comment_T), Order = 0 | 2)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T), Order = 0 | 2)]
        //[XmlElement("Token", typeof(Common.Token_T), Order = 1)]
        //[XmlElement("TemplateValue", typeof(TemplateValue_T), Order = 3)]
        //[XmlElement("Instance", typeof(Instance_T), Order = 4)]
        //[XmlElement("Parameter", typeof(Parameter_T), Order = 5)]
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
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Version):
                    Version = reader.ReadContentAsString();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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
                case "TemplateValue":
                    var templateValue = new TemplateValue_T();
                    templateValue.ReadXml(reader);
                    Items.Add(templateValue);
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
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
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
                        case TemplateValue_T templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instruction", Namespace = "", IsNullable = false)]
    public class Instruction_T_v2 : Instruction_T, IInstruction_v2
    {
        [XmlAttribute]
        [DefaultValue(false)]
        public bool Informative { get; set; } = false;

        [XmlAttribute]
        public int? UId { get; set; } = null;

        //[XmlElement("Blank", typeof(Common.Blank_T), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("NewLine", typeof(Common.NewLine_T), Order = 0 | 3 | 6 | 9)]
        //[XmlElement("TemplateValue", typeof(TemplateValue_T_v2), Order = 0)]
        //[XmlElement("Token", typeof(Common.Token_T_v2), Order = 0 | 2 | 5 | 8)]
        //[XmlElement("Instance", typeof(Instance_T_v2), Order = 1)]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T), Order = 4)]
        //[XmlElement("Parameter", typeof(Parameter_T_v2), Order = 7)]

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
                case "TemplateValue":
                    var templateValue = new TemplateValue_T_v2();
                    templateValue.ReadXml(reader);
                    Items.Add(templateValue);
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

            writer.WriteAttributeString(nameof(Informative), Informative.ToString().ToLower());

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
                        case TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instruction", Namespace = "", IsNullable = false)]
    public class Instruction_T_v3 : Instruction_T_v2, IInstruction_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Instance", typeof(Instance_T_v2))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v2))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v3))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v3))]
        //[XmlElement("TemplateValue", typeof(TemplateValue_T_v2))]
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instruction", Namespace = "", IsNullable = false)]
    public class Instruction_T_v4 : Instruction_T_v3, IInstruction_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Instance", typeof(Instance_T_v4))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v4))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v4))]
        //[XmlElement("TemplateValue", typeof(TemplateValue_T_v2))]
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

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Instruction", Namespace = "", IsNullable = false)]
    public class Instruction_T_v5 : Instruction_T_v4, IInstruction_v2
    {
        //[XmlElement("Blank", typeof(Common.Blank_T))]
        //[XmlElement("Comment", typeof(Common.Comment_T_v2))]
        //[XmlElement("Instance", typeof(Instance_T_v5))]
        //[XmlElement("LineComment", typeof(Common.LineComment_T_v3))]
        //[XmlElement("NamelessParameter", typeof(NamelessParameter_T_v5))]
        //[XmlElement("NewLine", typeof(Common.NewLine_T))]
        //[XmlElement("Parameter", typeof(Parameter_T_v5))]
        //[XmlElement("TemplateValue", typeof(TemplateValue_T_v2))]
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
