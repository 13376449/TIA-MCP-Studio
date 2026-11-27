using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IAlarmsSettings
    {
        List<IAlarmSupervisionCategory> AlarmSupervisionCategories { get; set; }

        IAlarmCategory AlarmInterlockCategory { get; set; }
        
        IAlarmCategory AlarmWarningCategory { get; set; }
    }

    public interface IAlarmsSettings_v4 : IAlarmsSettings
    {
        IAlarmCategory AlarmCategorySupervision { get; set; }

        IAlarmSubcategory AlarmSubcategory1Interlock { get; set; }
        IAlarmSubcategory AlarmSubcategory2Interlock { get; set; }

        IAlarmSubcategory AlarmSubcategory1Supervision { get; set; }
        IAlarmSubcategory AlarmSubcategory2Supervision { get; set; }

        IAlarmSubcategory AlarmSubcategory1Warning { get; set; }
        IAlarmSubcategory AlarmSubcategory2Warning { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmsSettings", IsNullable = false)]
    public class AlarmsSettings_T : ObjectBase, IAlarmsSettings
    {
        public List<IAlarmSupervisionCategory> AlarmSupervisionCategories { get; set; }

        public IAlarmCategory AlarmInterlockCategory { get; set; }

        public IAlarmCategory AlarmWarningCategory { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(AlarmSupervisionCategories):
                    reader.MoveToContent();
                    if (!reader.IsEmptyElement)
                    {
                        reader.Read();

                        AlarmSupervisionCategories = new List<IAlarmSupervisionCategory>();
                        while (reader.MoveToContent() == XmlNodeType.Element)
                        {
                            switch (reader.Name)
                            {
                                case "AlarmSupervisionCategory":
                                    var alarmSupervisionCategory = new AlarmSupervisionCategory_T();
                                    alarmSupervisionCategory.ReadXml(reader);
                                    AlarmSupervisionCategories.Add(alarmSupervisionCategory);
                                    break;

                                default: reader.Skip(); break;
                            }
                        }
                    }

                    if (reader.IsStartElement())
                        reader.Read();
                    else
                        reader.ReadEndElement();
                    break;
                case nameof(AlarmInterlockCategory):
                    var alarmInterlockCategory = new AlarmCategory_T();
                    alarmInterlockCategory.ReadXml(reader);
                    AlarmInterlockCategory = alarmInterlockCategory;
                    break;
                case nameof(AlarmWarningCategory):
                    var alarmWarningCategory = new AlarmCategory_T();
                    alarmWarningCategory.ReadXml(reader);
                    AlarmWarningCategory = alarmWarningCategory;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (AlarmSupervisionCategories?.Count > 0)
            {
                writer.WriteStartElement(nameof(AlarmSupervisionCategories));
                foreach (var item in AlarmSupervisionCategories)
                {
                    switch (item)
                    {
                        case AlarmSupervisionCategory_T alarmSupervisionCategory:
                            writer.WriteStartElement("AlarmSupervisionCategory");
                            alarmSupervisionCategory.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
                }
                writer.WriteEndElement();
            }

            if (AlarmInterlockCategory is AlarmCategory_T alarmInterlockCategory)
            {
                writer.WriteStartElement("AlarmInterlockCategory");
                alarmInterlockCategory?.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmWarningCategory is AlarmCategory_T alarmCategory)
            {
                writer.WriteStartElement("AlarmWarningCategory");
                alarmCategory?.WriteXml(writer);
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
    [XmlRoot("AlarmsSettings", IsNullable = false)]
    public class AlarmsSettings_T_v2 : AlarmsSettings_T, IAlarmsSettings
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(AlarmSupervisionCategories):
                    reader.MoveToContent();
                    if (!reader.IsEmptyElement)
                    {
                        reader.Read();

                        AlarmSupervisionCategories = new List<IAlarmSupervisionCategory>();
                        while (reader.MoveToContent() == XmlNodeType.Element)
                        {
                            switch (reader.Name)
                            {
                                case "AlarmSupervisionCategory":
                                    var alarmSupervisionCategory = new AlarmSupervisionCategory_T_v2();
                                    alarmSupervisionCategory.ReadXml(reader);
                                    AlarmSupervisionCategories.Add(alarmSupervisionCategory);
                                    break;

                                default: reader.Skip(); break;
                            }
                        }
                    }

                    if (reader.IsStartElement())
                        reader.Read();
                    else
                        reader.ReadEndElement();
                    break;
                case nameof(AlarmInterlockCategory):
                    var alarmInterlockCategory = new AlarmCategory_T();
                    alarmInterlockCategory.ReadXml(reader);
                    AlarmInterlockCategory = alarmInterlockCategory;
                    break;
                case nameof(AlarmWarningCategory):
                    var alarmWarningCategory = new AlarmCategory_T();
                    alarmWarningCategory.ReadXml(reader);
                    AlarmWarningCategory = alarmWarningCategory;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (AlarmSupervisionCategories?.Count > 0)
            {
                writer.WriteStartElement(nameof(AlarmSupervisionCategories));
                foreach (var item in AlarmSupervisionCategories)
                {
                    switch (item)
                    {
                        case AlarmSupervisionCategory_T_v2 alarmSupervisionCategory:
                            writer.WriteStartElement("AlarmSupervisionCategory");
                            alarmSupervisionCategory.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                    }
                }
                writer.WriteEndElement();
            }

            if (AlarmInterlockCategory is AlarmCategory_T alarmInterlockCategory)
            {
                writer.WriteStartElement("AlarmInterlockCategory");
                alarmInterlockCategory?.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmWarningCategory is AlarmCategory_T alarmCategory)
            {
                writer.WriteStartElement("AlarmWarningCategory");
                alarmCategory?.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph_v4 => SW.PlcBlocks.LADFBD_v3 + SW.PlcBlocks.CompileUnitCommon_v3 + SW.PlcBlocks.Access_v3 + SW.Common_v2</item>
    /// <item>SW.PlcBlocks.Graph_v5 => SW.PlcBlocks.LADFBD_v4 + SW.PlcBlocks.CompileUnitCommon_v4 + SW.PlcBlocks.Access_v4 + SW.Common_v3</item>
    /// <item>SW.PlcBlocks.Graph_v6 => SW.PlcBlocks.LADFBD_v5 + SW.PlcBlocks.CompileUnitCommon_v5 + SW.PlcBlocks.Access_v5 + SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("AlarmsSettings", IsNullable = false)]
    public class AlarmsSettings_T_v4 : AlarmsSettings_T_v2, IAlarmsSettings_v4
    {
        public IAlarmCategory AlarmCategorySupervision { get; set; }

        public IAlarmSubcategory AlarmSubcategory1Interlock { get; set; }

        public IAlarmSubcategory AlarmSubcategory2Interlock { get; set; }

        public IAlarmSubcategory AlarmSubcategory1Supervision { get; set; }

        public IAlarmSubcategory AlarmSubcategory2Supervision { get; set; }

        public IAlarmSubcategory AlarmSubcategory1Warning { get; set; }

        public IAlarmSubcategory AlarmSubcategory2Warning { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(AlarmSupervisionCategories):
                    reader.MoveToContent();
                    if (!reader.IsEmptyElement)
                    {
                        reader.Read();

                        AlarmSupervisionCategories = new List<IAlarmSupervisionCategory>();
                        while (reader.MoveToContent() == XmlNodeType.Element)
                        {
                            switch (reader.Name)
                            {
                                case "AlarmSupervisionCategory":
                                    var alarmSupervisionCategory = new AlarmSupervisionCategory_T_v2();
                                    alarmSupervisionCategory.ReadXml(reader);
                                    AlarmSupervisionCategories.Add(alarmSupervisionCategory);
                                    break;

                                default: reader.Skip(); break;
                            }
                        }
                    }

                    if (reader.IsStartElement())
                        reader.Read();
                    else
                        reader.ReadEndElement();
                    break;
                case nameof(AlarmInterlockCategory):
                    var alarmInterlockCategory = new AlarmCategory_T();
                    alarmInterlockCategory.ReadXml(reader);
                    AlarmInterlockCategory = alarmInterlockCategory;
                    break;
                case nameof(AlarmSubcategory1Interlock):
                    var alarmSubcategory1Interlock = new AlarmSubcategory_T();
                    alarmSubcategory1Interlock.ReadXml(reader);
                    AlarmSubcategory1Interlock = alarmSubcategory1Interlock;
                    break;
                case nameof(AlarmSubcategory2Interlock):
                    var alarmSubcategory2Interlock = new AlarmSubcategory_T();
                    alarmSubcategory2Interlock.ReadXml(reader);
                    AlarmSubcategory2Interlock = alarmSubcategory2Interlock;
                    break;

                case nameof(AlarmCategorySupervision):
                    var alarmCategorySupervision = new AlarmCategory_T();
                    alarmCategorySupervision.ReadXml(reader);
                    AlarmCategorySupervision = alarmCategorySupervision;
                    break;

                case nameof(AlarmWarningCategory):
                    var alarmWarningCategory = new AlarmCategory_T();
                    alarmWarningCategory.ReadXml(reader);
                    AlarmWarningCategory = alarmWarningCategory;
                    break;
                case nameof(AlarmSubcategory1Supervision):
                    var alarmSubcategory1Supervision = new AlarmSubcategory_T();
                    alarmSubcategory1Supervision.ReadXml(reader);
                    AlarmSubcategory1Supervision = alarmSubcategory1Supervision;
                    break;
                case nameof(AlarmSubcategory2Supervision):
                    var alarmSubcategory2Supervision = new AlarmSubcategory_T();
                    alarmSubcategory2Supervision.ReadXml(reader);
                    AlarmSubcategory2Supervision = alarmSubcategory2Supervision;
                    break;
                case nameof(AlarmSubcategory1Warning):
                    var alarmSubcategory1Warning = new AlarmSubcategory_T();
                    alarmSubcategory1Warning.ReadXml(reader);
                    AlarmSubcategory1Warning = alarmSubcategory1Warning;
                    break;
                case nameof(AlarmSubcategory2Warning):
                    var alarmSubcategory2Warning = new AlarmSubcategory_T();
                    alarmSubcategory2Warning.ReadXml(reader);
                    AlarmSubcategory2Warning = alarmSubcategory2Warning;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (AlarmSupervisionCategories?.Count > 0)
            {
                writer.WriteStartElement(nameof(AlarmSupervisionCategories));
                foreach (var item in AlarmSupervisionCategories)
                {
                    switch (item)
                    {
                        case AlarmSupervisionCategory_T_v2 alarmSupervisionCategory:
                            writer.WriteStartElement("AlarmSupervisionCategory");
                            alarmSupervisionCategory.WriteXml(writer); 
                            writer.WriteEndElement();
                            break;
                    }
                }
                writer.WriteEndElement();
            }

            if (AlarmInterlockCategory is AlarmCategory_T alarmInterlockCategory)
            {
                writer.WriteStartElement("AlarmInterlockCategory");
                alarmInterlockCategory?.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory1Interlock is AlarmSubcategory_T alarmSubcategory1)
            {
                writer.WriteStartElement("AlarmSubcategory1Interlock");
                alarmSubcategory1.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory2Interlock is AlarmSubcategory_T alarmSubcategory2)
            {
                writer.WriteStartElement("AlarmSubcategory2Interlock");
                alarmSubcategory2.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmCategorySupervision is AlarmCategory_T alarmCategorySupervision)
            {
                writer.WriteStartElement("AlarmCategorySupervision");
                alarmCategorySupervision.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmWarningCategory is AlarmCategory_T alarmCategory)
            {
                writer.WriteStartElement("AlarmWarningCategory");
                alarmCategory?.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory1Supervision is AlarmSubcategory_T alarmSubcategory1Supervision)
            {
                writer.WriteStartElement("AlarmSubcategory1Supervision");
                alarmSubcategory1Supervision.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory2Supervision is AlarmSubcategory_T alarmSubcategory2Supervision)
            {
                writer.WriteStartElement("AlarmSubcategory2Supervision");
                alarmSubcategory2Supervision.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory1Warning is AlarmCategory_T alarmCategory1Warning)
            {
                writer.WriteStartElement("AlarmSubcategory1Warning");
                alarmCategory1Warning.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmSubcategory2Warning is AlarmCategory_T alarmCategory2Warning)
            {
                writer.WriteStartElement("AlarmSubcategory2Warning");
                alarmCategory2Warning.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
