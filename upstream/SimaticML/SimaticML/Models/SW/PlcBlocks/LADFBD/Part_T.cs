using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.LADFBD
{
    public interface IPart : IEnumerable<ObjectBase>
    {
        int UId { get; set; }
        string Name { get; }
        string Version { get; set; }
        bool DisabledENO { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD => SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Part", IsNullable = false)]
    public class Part_T : ObjectBase, IPart
    {
        //[XmlElement("Equation", typeof(Equation_T))]                    // The equation of this part. This is only used for the Calculate box.
        //[XmlElement("Instance", typeof(Access.Instance_T))]
        //[XmlElement("TemplateValue", typeof(Access.TemplateValue_T))]
        //[XmlElement("AutomaticTyped", typeof(AutomaticTyped_T))]
        //[XmlElement("Invisible", typeof(Invisible_T))]
        //[XmlElement("Negated", typeof(Neg_T))]
        protected internal List<ObjectBase> Items { get; set; }
        public ObjectBase this[int key] { get => Items[key]; set => Items[key] = value; }

        public Common.IComment_T Comment { get; set; }

        [XmlAttribute]
        public int UId { get; set; }

        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public string Version { get; set; }

        [XmlAttribute]
        [DefaultValue(false)]
        public bool DisabledENO { get; set; } = false;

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
                case nameof(DisabledENO):
                    DisabledENO = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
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
                case "Equation":
                    var equation = new Equation_T();
                    equation.ReadXml(reader);
                    Items.Add(equation);
                    break;
                case "Instance":
                    var instance = new Access.Instance_T();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T();
                    template.ReadXml(reader);
                    Items.Add(template);
                    break;
                case "AutomaticTyped":
                    var type = new AutomaticTyped_T();
                    type.ReadXml(reader);
                    Items.Add(type);
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Items.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Items.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(DisabledENO), DisabledENO.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Equation_T equation:
                            writer.WriteStartElement("Equation");
                            equation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Instance_T instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.TemplateValue_T templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v2 => SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Part", IsNullable = false)]
    public class Part_T_v2 : Part_T, IPart
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(DisabledENO):
                    DisabledENO = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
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
                case "Equation":
                    var equation = new Equation_T();
                    equation.ReadXml(reader);
                    Items.Add(equation);
                    break;
                case "Instance":
                    var instance = new Access.Instance_T_v2();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    Items.Add(template);
                    break;
                case "AutomaticTyped":
                    var type = new AutomaticTyped_T();
                    type.ReadXml(reader);
                    Items.Add(type);
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Items.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Items.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(DisabledENO), DisabledENO.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Equation_T equation:
                            writer.WriteStartElement("Equation");
                            equation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Instance_T_v2 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v3 => SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Part", IsNullable = false)]
    public class Part_T_v3 : Part_T_v2, IPart
    {
        //[XmlElement("Instance", typeof(Access.Instance_T_v3))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(DisabledENO):
                    DisabledENO = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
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
                case "Equation":
                    var equation = new Equation_T();
                    equation.ReadXml(reader);
                    Items.Add(equation);
                    break;
                case "Instance":
                    var instance = new Access.Instance_T_v3();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    Items.Add(template);
                    break;
                case "AutomaticTyped":
                    var type = new AutomaticTyped_T();
                    type.ReadXml(reader);
                    Items.Add(type);
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Items.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Items.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(DisabledENO), DisabledENO.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Equation_T equation:
                            writer.WriteStartElement("Equation");
                            equation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Instance_T_v3 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v4 => SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Part", IsNullable = false)]
    public class Part_T_v4 : Part_T_v3, IPart
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(DisabledENO):
                    DisabledENO = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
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
                case "Equation":
                    var equation = new Equation_T();
                    equation.ReadXml(reader);
                    Items.Add(equation);
                    break;
                case "Instance":
                    var instance = new Access.Instance_T_v4();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    Items.Add(template);
                    break;
                case "AutomaticTyped":
                    var type = new AutomaticTyped_T();
                    type.ReadXml(reader);
                    Items.Add(type);
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Items.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Items.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(DisabledENO), DisabledENO.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Equation_T equation:
                            writer.WriteStartElement("Equation");
                            equation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Instance_T_v4 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD_v5 => SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Part", IsNullable = false)]
    public class Part_T_v5 : Part_T_v4, IPart
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(DisabledENO):
                    DisabledENO = reader.ReadContentAsBoolean();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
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
                case "Equation":
                    var equation = new Equation_T();
                    equation.ReadXml(reader);
                    Items.Add(equation);
                    break;
                case "Instance":
                    var instance = new Access.Instance_T_v5();
                    instance.ReadXml(reader);
                    Items.Add(instance);
                    break;
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case "TemplateValue":
                    var template = new Access.TemplateValue_T_v2();
                    template.ReadXml(reader);
                    Items.Add(template);
                    break;
                case "AutomaticTyped":
                    var type = new AutomaticTyped_T();
                    type.ReadXml(reader);
                    Items.Add(type);
                    break;
                case "Invisible":
                    var invisible = new Invisible_T();
                    invisible.ReadXml(reader);
                    Items.Add(invisible);
                    break;
                case "Negated":
                    var neg = new Neg_T();
                    neg.ReadXml(reader);
                    Items.Add(neg);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(DisabledENO), DisabledENO.ToString().ToLower());
            writer.WriteAttributeString(nameof(UId), UId.ToString());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Version), Version);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Equation_T equation:
                            writer.WriteStartElement("Equation");
                            equation.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.Instance_T_v5 instance:
                            writer.WriteStartElement("Instance");
                            instance.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Access.TemplateValue_T_v2 templateValue:
                            writer.WriteStartElement("TemplateValue");
                            templateValue.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case AutomaticTyped_T automaticTyped:
                            writer.WriteStartElement("AutomaticTyped");
                            automaticTyped.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Invisible_T invisible:
                            writer.WriteStartElement("Invisible");
                            invisible.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Neg_T neg:
                            writer.WriteStartElement("Negated");
                            neg.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
