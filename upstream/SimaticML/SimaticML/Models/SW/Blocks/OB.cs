using System;
using System.ComponentModel;
using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML.SW.Blocks
{
    [Serializable]
    [XmlRoot(IsNullable = false)]
    public class OB : Object_T, IXmlSerializable
    {
        [XmlElement("AttributeList", typeof(AttributesOb))]
        public override IAttributeList Attributes { get; set; }

        public XmlSchema GetSchema() => null;

        public void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                switch (reader.LocalName)
                {
                    case nameof(ID):
                        ID = reader.ReadContentAsString();
                        break;

                    case nameof(CompositionName):
                        CompositionName = reader.ReadContentAsString();
                        CompositionNameSpecified = true;
                        break;

                    default:
                        break;
                }
            }

            reader.MoveToContent();
            if (!reader.IsEmptyElement)
            {
                reader.Read();
                while (reader.MoveToContent() == XmlNodeType.Element)
                {
                    switch(reader.Name)
                    {
                        case "AttributeList":
                            var attributes = new AttributesOb();
                            attributes.ReadXml(reader);
                            Attributes = attributes;
                            break;
                        case "ObjectList":
                            reader.Read();
                            var items = Helpers.ObjectListHelper.Read(reader);
                            if (items.Length > 0) Items = items;
                            break;
                        default:
                            reader.Skip(); 
                            break;
                    }
                }
            }

            if (reader.IsStartElement())
                reader.Read();
            else
                reader.ReadEndElement();
        }

        public void WriteXml(XmlWriter writer)
        {
            writer.WriteStartElement("SW.Blocks.OB");

            writer.WriteAttributeString("ID", ID);
            if(CompositionNameSpecified)
                writer.WriteAttributeString("CompositionName", CompositionName);

            writer.WriteStartElement("AttributeList");
            Attributes.WriteXml(writer);
            writer.WriteEndElement();

            writer.WriteStartElement("ObjectList");
            foreach (var item in Items)
            {
                Helpers.ObjectListHelper.Write(writer, item);
            }
            writer.WriteEndElement();

            writer.WriteEndElement();
        }
    }

    public class AttributesOb : AttributeList_G, IXmlSerializable
    {
        public long? ApplicationCycle { get; set; } = null;
        [XmlIgnore]
        public bool ApplicationCycleSpecified { get; set; }

        public bool? AutomaticMinimum { get; set; } = null;
        [XmlIgnore]
        public bool AutomaticMinimumSpecified { get; set; }

        public string ConstantName { get; set; } = null;
        [XmlIgnore]
        public bool ConstantNameSpecified { get; set; }

        public long? CycleTimeDistributedIO { get; set; } = null;
        [XmlIgnore]
        public bool CycleTimeDistributedIOSpecified { get; set; }

        public long? CyclicApplicationCycleTime { get; set; } = null;
        [XmlIgnore]
        public bool CyclicApplicationCycleTimeSpecified { get; set; }

        [DefaultValue(100_000)]
        public int CyclicTime { get; set; } = 100_000;
        [XmlIgnore]
        public bool CyclicTimeSpecified { get; set; }

        //[DefaultValue(Cyclic)]
        //public OBDataExchangeMode DataExchangeMode { get; set; }

        public double? DelayTime { get; set; } = null;
        [XmlIgnore]
        public bool DelayTimeSpecified { get; set; }

        public string DistributedIOName { get; set; } = null;
        [XmlIgnore]
        public bool DistributedIONameSpecified { get; set; }

        public int? DistributedIONumber { get; set; } = null;
        [XmlIgnore]
        public bool DistributedIONumberSpecified { get; set; }

        public bool? EnableTimeError { get; set; } = null;
        [XmlIgnore]
        public bool EnableTimeErrorSpecified { get; set; }

        public string EventClass { get; set; } = null;
        [XmlIgnore]
        public bool EventClassSpecified { get; set; }

        public int? EventsToBeQueued { get; set; } = null;
        [XmlIgnore]
        public bool EventsToBeQueuedSpecified { get; set; }

        public int? EventThresholdForTimeError { get; set; } = null;
        [XmlIgnore]
        public bool EventThresholdForTimeErrorSpecified { get; set; }

        //[DefaultValue(Never)]
        //public OBExecution Execution { get; set; }
        //public bool ExecutionSpecified { get; set; }

        public long? Factor { get; set; } = null;
        [XmlIgnore]
        public bool FactorSpecified { get; set; }

        [DefaultValue(0)]
        public int PhaseOffset { get; set; } = 0;
        [XmlIgnore]
        public bool PhaseOffsetSpecified { get; set; }

        public int? PriorityNumber { get; set; } = null;
        [XmlIgnore]
        public bool PriorityNumberSpecified { get; set; }

        public uint? ProcessImagePartNumber { get; set; } = null;
        [XmlIgnore]
        public bool ProcessImagePartNumberSpecified { get; set; }

        public bool? ReportEvents { get; set; } = null;
        [XmlIgnore]
        public bool ReportEventsSpecified { get; set; }

        public string SecondaryType { get; set; } = null;
        [XmlIgnore]
        public bool SecondaryTypeSpecified { get; set; }

        [DefaultValue("​1/1/2012")]
        public DateTime StartDate { get; set; } = new DateTime(2012, 1, 1);
        [XmlIgnore]
        public bool StartDateSpecified { get; set; }

        public long? SynchronousApplicationCycleTime { get; set; } = null;
        [XmlIgnore]
        public bool SynchronousApplicationCycleTimeSpecified { get; set; }

        //[DefaultValue(System)]
        //public OBTimeMode TimeMode { get; set; }
        //[XmlIgnore]
        //public bool TimeModeSpecified { get; set; }

        [DefaultValue("​12:00 AM")]
        public TimeSpan TimeOfDay { get; set; } = new TimeSpan(0, 0, 0);
        [XmlIgnore]
        public bool TimeOfDaySpecified { get; set; }

        [DefaultValue("0xffff")]
        public uint? TransformationDBNumber { get; set; } = null;
        [XmlIgnore]
        public bool TransformationDBNumberSpecified { get; set; }

        [DefaultValue(false)]
        public bool HandleErrorsWithinBlock { get; set; } = false;
        [XmlIgnore]
        public bool HandleErrorsWithinBlockSpecified { get; set; }

        public override XmlSchema GetSchema() => null;

        public override void ReadXml(XmlReader reader)
        {
            while (reader.MoveToNextAttribute())
            {
                switch (reader.LocalName)
                {
                    default:
                        break;
                }
            }

            reader.Read();

            while (reader.MoveToContent() == XmlNodeType.Element)
            {
                switch (reader.Name)
                {

                    case nameof(ApplicationCycle):
                        ApplicationCycle = reader.ReadElementContentAsLong();
                        ApplicationCycleSpecified = true;
                        break;
                    case nameof(AutomaticMinimum):
                        AutomaticMinimum = reader.ReadElementContentAsBoolean();
                        AutomaticMinimumSpecified = true;
                        break;
                    case nameof(ConstantName):
                        ConstantName = reader.ReadElementContentAsString();
                        ConstantNameSpecified = true;
                        break;
                    case nameof(CycleTimeDistributedIO):
                        CycleTimeDistributedIO = reader.ReadElementContentAsLong();
                        CycleTimeDistributedIOSpecified = true;
                        break;
                    case nameof(CyclicApplicationCycleTime):
                        CyclicApplicationCycleTime = reader.ReadElementContentAsLong();
                        CyclicApplicationCycleTimeSpecified = true;
                        break;
                    case nameof(CyclicTime):
                        CyclicTime = reader.ReadElementContentAsInt();
                        CyclicTimeSpecified = true;
                        break;
                    //case nameof(DataExchangeMode):
                    //    throw new NotImplementedException();
                    //    break;
                    case nameof(DelayTime):
                        DelayTime = reader.ReadElementContentAsDouble();
                        DelayTimeSpecified = true;
                        break;
                    case nameof(DistributedIOName):
                        DistributedIOName = reader.ReadElementContentAsString();
                        DistributedIONameSpecified = true;
                        break;
                    case nameof(DistributedIONumber):
                        DistributedIONumber = reader.ReadElementContentAsInt();
                        DistributedIONumberSpecified = true;
                        break;
                    case nameof(EnableTimeError):
                        EnableTimeError = reader.ReadElementContentAsBoolean();
                        EnableTimeErrorSpecified = true;
                        break;
                    case nameof(EventClass):
                        EventClass = reader.ReadElementContentAsString();
                        EventClassSpecified = true;
                        break;
                    case nameof(EventsToBeQueued):
                        EventsToBeQueued = reader.ReadElementContentAsInt();
                        EventsToBeQueuedSpecified = true;
                        break;
                    case nameof(EventThresholdForTimeError):
                        EventThresholdForTimeError = reader.ReadElementContentAsInt();
                        EventThresholdForTimeErrorSpecified = true;
                        break;
                    //case nameof(Execution):
                    //    throw new NotImplementedException();
                    //    break;
                    case nameof(Factor):
                        Factor = reader.ReadElementContentAsLong();
                        FactorSpecified = true;
                        break;
                    case nameof(PhaseOffset):
                        PhaseOffset = reader.ReadElementContentAsInt();
                        PhaseOffsetSpecified = true;
                        break;
                    case nameof(PriorityNumber):
                        PriorityNumber = reader.ReadElementContentAsInt();
                        PriorityNumberSpecified = true;
                        break;
                    case nameof(ProcessImagePartNumber):
                        ProcessImagePartNumber = (uint)reader.ReadElementContentAsInt();
                        ProcessImagePartNumberSpecified = true;
                        break;
                    case nameof(ReportEvents):
                        ReportEvents = reader.ReadElementContentAsBoolean();
                        ReportEventsSpecified = true;
                        break;
                    case nameof(SecondaryType):
                        SecondaryType = reader.ReadElementContentAsString();
                        SecondaryTypeSpecified = true;
                        break;
                    case nameof(StartDate):
                        StartDate = reader.ReadElementContentAsDateTime();
                        StartDateSpecified = true;
                        break;
                    case nameof(SynchronousApplicationCycleTime):
                        SynchronousApplicationCycleTime = reader.ReadElementContentAsLong();
                        SynchronousApplicationCycleTimeSpecified = true;
                        break;
                    //case nameof(TimeMode):
                    //    throw new NotImplementedException();
                    //    break;
                    case nameof(TimeOfDay):
                        TimeOfDay = reader.ReadElementContentAsDateTime().TimeOfDay;
                        TimeOfDaySpecified = true;
                        break;
                    case nameof(TransformationDBNumber):
                        TransformationDBNumber = (uint)reader.ReadElementContentAsInt();
                        TransformationDBNumberSpecified = true;
                        break;
                    case nameof(HandleErrorsWithinBlock):
                        HandleErrorsWithinBlock = reader.ReadElementContentAsBoolean();
                        HandleErrorsWithinBlockSpecified = true;
                        break;

                    default:
                        if(!base.ReadCommonAttributes(reader))
                        {
                            reader.Skip();
                        }
                        break;
                }

            }

            reader.ReadEndElement();
        }

        public override void WriteXml(XmlWriter writer)
        {
            base.WriteCommonAttributes(writer);

            if (ApplicationCycleSpecified | ApplicationCycle != null)
                writer.WriteElementString(nameof(ApplicationCycle), ApplicationCycle.ToString());

            if (AutomaticMinimumSpecified | AutomaticMinimum != null)
                writer.WriteElementString(nameof(AutomaticMinimum), AutomaticMinimum.ToString().ToLower());

            if (ConstantNameSpecified)
                writer.WriteElementString(nameof(ConstantName), ConstantName);

            if (CycleTimeDistributedIOSpecified | CycleTimeDistributedIO != null)
                writer.WriteElementString(nameof(CycleTimeDistributedIO), CycleTimeDistributedIO.ToString());

            if (CyclicApplicationCycleTimeSpecified | CyclicApplicationCycleTime != null)
                writer.WriteElementString(nameof(CyclicApplicationCycleTime), CyclicApplicationCycleTime.ToString());

            if (CyclicTimeSpecified | CyclicTime != 100_000)
                writer.WriteElementString(nameof(CyclicTime), CyclicTime.ToString());

            //if (DataExchangeModeSpecified)
            //    writer.WriteElementString(nameof(DataExchangeMode), DataExchangeMode.ToString());

            if (DelayTimeSpecified | DelayTime != null)
                writer.WriteElementString(nameof(DelayTime), DelayTime.ToString());

            if (DistributedIONameSpecified)
                writer.WriteElementString(nameof(DistributedIOName), DistributedIOName);

            if (DistributedIONumberSpecified | DistributedIONumber != null)
                writer.WriteElementString(nameof(DistributedIONumber), DistributedIONumber.ToString());

            if (EnableTimeErrorSpecified | EnableTimeError != null)
                writer.WriteElementString(nameof(EnableTimeError), EnableTimeError.ToString().ToLower());

            if (EventClassSpecified)
                writer.WriteElementString(nameof(EventClass), EventClass);

            if (EventsToBeQueuedSpecified | EventsToBeQueued != null)
                writer.WriteElementString(nameof(EventsToBeQueued), EventsToBeQueued.ToString());

            if (EventThresholdForTimeErrorSpecified | EventThresholdForTimeError != null)
                writer.WriteElementString(nameof(EventThresholdForTimeError), EventThresholdForTimeError.ToString());

            //if (ExecutionSpecified)
            //    writer.WriteElementString(nameof(Execution), Execution.ToString());

            if (FactorSpecified | Factor != null)
                writer.WriteElementString(nameof(Factor), Factor.ToString());

            if (PhaseOffsetSpecified | PhaseOffset != 0)
                writer.WriteElementString(nameof(PhaseOffset), PhaseOffset.ToString());

            if (PriorityNumberSpecified | PriorityNumber != null)
                writer.WriteElementString(nameof(PriorityNumber), PriorityNumber.ToString());

            if (ProcessImagePartNumberSpecified | ProcessImagePartNumber != null)
                writer.WriteElementString(nameof(ProcessImagePartNumber), ProcessImagePartNumber.ToString());

            if(ReportEventsSpecified | ReportEvents != null)
                writer.WriteElementString(nameof(ReportEvents), ReportEvents.ToString().ToLower());

            if (SecondaryTypeSpecified)
                writer.WriteElementString(nameof(SecondaryType), SecondaryType);

            if (StartDateSpecified)
                writer.WriteElementString(nameof(StartDate), XmlConvert.ToString(StartDate, XmlDateTimeSerializationMode.Local));

            if (SynchronousApplicationCycleTimeSpecified | SynchronousApplicationCycleTime != null)
                writer.WriteElementString(nameof(SynchronousApplicationCycleTime), SynchronousApplicationCycleTime.ToString());

            //if (TimeModeSpecified)
            //    writer.WriteElementString(nameof(TimeMode), TimeMode.ToString());

            if (TimeOfDaySpecified | TimeOfDay != new TimeSpan(0, 0, 0)) 
                writer.WriteElementString(nameof(TimeOfDay), XmlConvert.ToString(DateTime.MinValue.Add(TimeOfDay), XmlDateTimeSerializationMode.Local).Substring(11));

            if (TransformationDBNumberSpecified | TransformationDBNumber != null)
                writer.WriteElementString(nameof(TransformationDBNumber), TransformationDBNumber.ToString());

            if (HandleErrorsWithinBlockSpecified | HandleErrorsWithinBlock != false)
                writer.WriteElementString(nameof(HandleErrorsWithinBlock), HandleErrorsWithinBlock.ToString().ToLower());
        }
    }
}
