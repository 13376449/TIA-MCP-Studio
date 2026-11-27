using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IInterlocks
    {
        IAlarmSupportingLanguageModule Interlock { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Interlocks", IsNullable = false)]
    public class Interlocks_T : ObjectBase, IInterlocks
    {
        public IAlarmSupportingLanguageModule Interlock { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Interlock):
                    var interlock = new AlarmSupportingLanguageModule_T();
                    interlock.ReadXml(reader);
                    Interlock = interlock;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Interlock is AlarmSupportingLanguageModule_T interlock)
            {
                writer.WriteStartElement(nameof(Interlock));
                interlock.WriteXml(writer);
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
    [XmlRoot("Interlocks", IsNullable = false)]
    public class Interlocks_T_v2 : Interlocks_T, IInterlocks
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Interlock):
                    var interlock = new AlarmSupportingLanguageModule_T_v2();
                    interlock.ReadXml(reader);
                    Interlock = interlock;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Interlock is AlarmSupportingLanguageModule_T_v2 interlock)
            {
                writer.WriteStartElement(nameof(Interlock));
                interlock.WriteXml(writer);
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
    [XmlRoot("Interlocks", IsNullable = false)]
    public class Interlocks_T_v4 : Interlocks_T_v2, IInterlocks
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Interlock):
                    var interlock = new AlarmSupportingLanguageModule_T_v4();
                    interlock.ReadXml(reader);
                    Interlock = interlock;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Interlock is AlarmSupportingLanguageModule_T_v4 interlock)
            {
                writer.WriteStartElement(nameof(Interlock));
                interlock.WriteXml(writer);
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
    [XmlRoot("Interlocks", IsNullable = false)]
    public class Interlocks_T_v5 : Interlocks_T_v4, IInterlocks
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Interlock):
                    var interlock = new AlarmSupportingLanguageModule_T_v5();
                    interlock.ReadXml(reader);
                    Interlock = interlock;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Interlock is AlarmSupportingLanguageModule_T_v5 interlock)
            {
                writer.WriteStartElement(nameof(Interlock));
                interlock.WriteXml(writer);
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
    [XmlRoot("Interlocks", IsNullable = false)]
    public class Interlocks_T_v6 : Interlocks_T_v5, IInterlocks
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Interlock):
                    var interlock = new AlarmSupportingLanguageModule_T_v6();
                    interlock.ReadXml(reader);
                    Interlock = interlock;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Interlock is AlarmSupportingLanguageModule_T_v6 interlock)
            {
                writer.WriteStartElement(nameof(Interlock));
                interlock.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
