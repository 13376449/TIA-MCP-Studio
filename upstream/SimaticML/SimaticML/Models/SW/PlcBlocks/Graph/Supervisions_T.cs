using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface ISupervisions
    {
        IAlarmSupportingLanguageModule Supervision { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Supervisions", IsNullable = false)]
    public class Supervisions_T : ObjectBase, ISupervisions
    {
        public IAlarmSupportingLanguageModule Supervision { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Supervision):
                    var supervision = new AlarmSupportingLanguageModule_T();
                    supervision.ReadXml(reader);
                    Supervision = supervision;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Supervision is AlarmSupportingLanguageModule_T supervision)
            { 
                writer.WriteStartElement(nameof(Supervision));
                supervision.WriteXml(writer); 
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
    [XmlRoot("Supervisions", IsNullable = false)]
    public class Supervisions_T_v2 : Supervisions_T, ISupervisions
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Supervision):
                    var supervision = new AlarmSupportingLanguageModule_T_v2();
                    supervision.ReadXml(reader);
                    Supervision = supervision;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Supervision is AlarmSupportingLanguageModule_T_v2 supervision)
            {
                writer.WriteStartElement(nameof(Supervision));
                supervision.WriteXml(writer);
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
    [XmlRoot("Supervisions", IsNullable = false)]
    public class Supervisions_T_v4 : Supervisions_T_v2, ISupervisions
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Supervision):
                    var supervision = new AlarmSupportingLanguageModule_T_v4();
                    supervision.ReadXml(reader);
                    Supervision = supervision;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Supervision is AlarmSupportingLanguageModule_T_v4 supervision)
            {
                writer.WriteStartElement(nameof(Supervision));
                supervision.WriteXml(writer);
                writer.WriteEndElement();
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
    [XmlRoot("Supervisions", IsNullable = false)]
    public class Supervisions_T_v5 : Supervisions_T_v4, ISupervisions
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Supervision):
                    var supervision = new AlarmSupportingLanguageModule_T_v5();
                    supervision.ReadXml(reader);
                    Supervision = supervision;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Supervision is AlarmSupportingLanguageModule_T_v5 supervision)
            {
                writer.WriteStartElement(nameof(Supervision));
                supervision.WriteXml(writer);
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
    [XmlRoot("Supervisions", IsNullable = false)]
    public class Supervisions_T_v6 : Supervisions_T_v5, ISupervisions
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Supervision):
                    var supervision = new AlarmSupportingLanguageModule_T_v6();
                    supervision.ReadXml(reader);
                    Supervision = supervision;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Supervision is AlarmSupportingLanguageModule_T_v6 supervision)
            {
                writer.WriteStartElement(nameof(Supervision));
                supervision.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
