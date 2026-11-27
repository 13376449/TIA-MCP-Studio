using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IPermanentOperation
    {
        Common.IComment_T Title { get; set; }
        LADFBD.IFlgNet_T FlgNet { get; set; }
        ProgrammingLanguage_TE ProgrammingLanguage { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PermanentOperation", IsNullable = false)]
    public class PermanentOperation_T : ObjectBase, IPermanentOperation
    {
        public Common.IComment_T Title { get; set; }

        public LADFBD.IFlgNet_T FlgNet { get; set; }

        [XmlAttribute]
        public ProgrammingLanguage_TE ProgrammingLanguage { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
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
                case nameof(Title):
                    var title = new Common.Comment_T();
                    title.ReadXml(reader);
                    Title = title;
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
            writer.WriteAttributeString(nameof(ProgrammingLanguage), ProgrammingLanguage.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndDocument();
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
    [XmlRoot("PermanentOperation", IsNullable = false)]
    public class PermanentOperation_T_v2 : PermanentOperation_T, IPermanentOperation
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Title):
                    var title = new Common.Comment_T_v2();
                    title.ReadXml(reader);
                    Title = title;
                    break;
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v2();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v2 flgNet)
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
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PermanentOperation", IsNullable = false)]
    public class PermanentOperation_T_v4 : PermanentOperation_T_v2, IPermanentOperation
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v3();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v3 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndDocument();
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
    [XmlRoot("PermanentOperation", IsNullable = false)]
    public class PermanentOperation_T_v5 : PermanentOperation_T_v4, IPermanentOperation
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v4();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v4 flgNet)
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
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("PermanentOperation", IsNullable = false)]
    public class PermanentOperation_T_v6 : PermanentOperation_T_v5, IPermanentOperation
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(FlgNet):
                    var flgNet = new LADFBD.FlgNet_T_v5();
                    flgNet.ReadXml(reader);
                    FlgNet = flgNet;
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (FlgNet is LADFBD.FlgNet_T_v5 flgNet)
            {
                writer.WriteStartElement(nameof(FlgNet));
                flgNet.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
