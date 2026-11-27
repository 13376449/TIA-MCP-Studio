using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface ITransition
    {
        Common.IComment_T Comment { get; set; }
        LADFBD.IFlgNet_T FlgNet { get; set; }
        bool IsMissing { get; set; }
        string Name { get; set; }
        int Number { get; set; }
        ProgrammingLanguage_TE ProgrammingLanguage { get; set; }
    }

    public interface ITransition_v2 : ITransition
    {
        List<Common.IMultiLanguageText_v2> TransitionName { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Transition", IsNullable = false)]
    public class Transition_T : ObjectBase, ITransition
    {
        public Common.IComment_T Comment { get; set; }

        public LADFBD.IFlgNet_T FlgNet { get; set; }

        [XmlAttribute]
        [DefaultValue(false)]
        public bool IsMissing { get; set; } = false;

        [XmlAttribute]
        public string Name { get; set; }

        [XmlAttribute]
        public int Number { get; set; }

        [XmlAttribute]
        public ProgrammingLanguage_TE ProgrammingLanguage { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(IsMissing):
                    IsMissing = reader.ReadContentAsBoolean();
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadContentAsString(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(IsMissing), IsMissing.ToString().ToLower());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T comment) 
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v2 => SW.PlcBlocks.LADFBD_v2 + SW.PlcBlocks.CompileUnitCommon_v2 + SW.PlcBlocks.Access_v2 + SW.Common_v2 </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Transition", IsNullable = false)]
    public class Transition_T_v2 : Transition_T, ITransition_v2
    {
        [XmlArrayItem("MultiLanguageText", IsNullable = false)]
        public List<Common.IMultiLanguageText_v2> TransitionName { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(IsMissing):
                    IsMissing = reader.ReadContentAsBoolean();
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadContentAsString(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v2();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;
                case nameof(TransitionName):
                    var text = new Common.MultiLanguageText_T_v2();
                    text.ReadXml(reader);
                    TransitionName.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(IsMissing), IsMissing.ToString().ToLower());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v2 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TransitionName?.Count > 0)
                foreach (var item in TransitionName)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T_v2 text:
                            writer.WriteStartElement("TransitionName");
                            text.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Transition", IsNullable = false)]
    public class Transition_T_v4 : Transition_T_v2, ITransition_v2
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(IsMissing):
                    IsMissing = reader.ReadContentAsBoolean();
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadContentAsString(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v3();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;
                case nameof(TransitionName):
                    var text = new Common.MultiLanguageText_T_v2();
                    text.ReadXml(reader);
                    TransitionName.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(IsMissing), IsMissing.ToString().ToLower());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v3 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TransitionName?.Count > 0)
                foreach (var item in TransitionName)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T_v2 text:
                            writer.WriteStartElement("TransitionName");
                            text.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Transition", IsNullable = false)]
    public class Transition_T_v5 : Transition_T_v4, ITransition_v2
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(IsMissing):
                    IsMissing = reader.ReadContentAsBoolean();
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadContentAsString(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v4();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;
                case nameof(TransitionName):
                    var text = new Common.MultiLanguageText_T_v2();
                    text.ReadXml(reader);
                    TransitionName.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(IsMissing), IsMissing.ToString().ToLower());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v4 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TransitionName?.Count > 0)
                foreach (var item in TransitionName)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T_v2 text:
                            writer.WriteStartElement("TransitionName");
                            text.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Transition", IsNullable = false)]
    public class Transition_T_v6 : Transition_T_v5, ITransition_v2
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(IsMissing):
                    IsMissing = reader.ReadContentAsBoolean();
                    break;
                case nameof(Name):
                    Name = reader.ReadContentAsString();
                    break;
                case nameof(Number):
                    Number = reader.ReadContentAsInt();
                    break;
                case nameof(ProgrammingLanguage):
                    Enum.TryParse<ProgrammingLanguage_TE>(reader.ReadContentAsString(), out var programmingLanguage);
                    ProgrammingLanguage = programmingLanguage;
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v5();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;
                case nameof(TransitionName):
                    var text = new Common.MultiLanguageText_T_v2();
                    text.ReadXml(reader);
                    TransitionName.Add(text);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(IsMissing), IsMissing.ToString().ToLower());
            writer.WriteAttributeString(nameof(Name), Name);
            writer.WriteAttributeString(nameof(Number), Number.ToString());
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v5 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (TransitionName?.Count > 0)
                foreach (var item in TransitionName)
                    switch (item)
                    {
                        case Common.MultiLanguageText_T_v2 text:
                            writer.WriteStartElement("TransitionName");
                            text.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
