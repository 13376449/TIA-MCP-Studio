using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IGraph
    {
        IPermanentOperations PreOperations { get; set; }
        List<ISequence> Sequences { get; set; }
        IPermanentOperations PostOperations { get; set; }
        IAlarmsSettings AlarmsSettings { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Graph", IsNullable = false)]
    public class Graph_T : ObjectBase, IGraph
    {
        public IPermanentOperations PreOperations { get; set; }

        [XmlElement("Sequence")]
        public List<ISequence> Sequences { get; set; }

        public IPermanentOperations PostOperations { get; set; }

        public IAlarmsSettings AlarmsSettings { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Sequence":
                    var sequence = new Sequence_T();
                    sequence.ReadXml(reader);
                    Sequences.Add(sequence);
                    break;
                case nameof(PostOperations):
                    var postOperations = new PermanentOperations_T();
                    postOperations.ReadXml(reader);
                    PostOperations = postOperations;
                    break;
                case nameof(PreOperations):
                    var preOperations = new PermanentOperations_T();
                    preOperations.ReadXml(reader);
                    PreOperations = preOperations;
                    break;
                case nameof(AlarmsSettings):
                    var alarmsSettings = new AlarmsSettings_T();
                    alarmsSettings.ReadXml(reader);
                    AlarmsSettings = alarmsSettings;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Sequences?.Count > 0)
                foreach (var item in Sequences)
                    switch (item)
                    {
                        case Sequence_T sequence:
                            writer.WriteStartElement("Sequence");
                            sequence.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (PostOperations is PermanentOperations_T postOperations)
            {
                writer.WriteStartElement(nameof(PostOperations));
                postOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PreOperations is PermanentOperations_T preOperations)
            {
                writer.WriteStartElement(nameof(PreOperations));
                preOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmsSettings is AlarmsSettings_T alarmsSettings)
            {
                writer.WriteStartElement(nameof(AlarmsSettings));
                alarmsSettings.WriteXml(writer);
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
    [XmlRoot("Graph", IsNullable = false)]
    public class Graph_T_v2 : Graph_T, IGraph
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Sequence":
                    var sequence = new Sequence_T_v2();
                    sequence.ReadXml(reader);
                    Sequences.Add(sequence);
                    break;
                case nameof(AlarmsSettings):
                    var alarmsSettings = new AlarmsSettings_T_v2();
                    alarmsSettings.ReadXml(reader);
                    AlarmsSettings = alarmsSettings;
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Sequences?.Count > 0)
                foreach (var item in Sequences)
                    switch (item)
                    {
                        case Sequence_T_v2 sequence:
                            writer.WriteStartElement("Sequence");
                            sequence.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (PostOperations is PermanentOperations_T postOperations)
            {
                writer.WriteStartElement(nameof(PostOperations));
                postOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PreOperations is PermanentOperations_T preOperations)
            {
                writer.WriteStartElement(nameof(PreOperations));
                preOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmsSettings is AlarmsSettings_T_v2 alarmsSettings)
            {
                writer.WriteStartElement(nameof(AlarmsSettings));
                alarmsSettings.WriteXml(writer);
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
    [XmlRoot("Graph", IsNullable = false)]
    public class Graph_T_v4 : Graph_T_v2
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Sequence":
                    var sequence = new Sequence_T_v4();
                    sequence.ReadXml(reader);
                    Sequences.Add(sequence);
                    break;
                case nameof(AlarmsSettings):
                    var alarmsSettings = new AlarmsSettings_T_v4();
                    alarmsSettings.ReadXml(reader);
                    AlarmsSettings = alarmsSettings;
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Sequences?.Count > 0)
                foreach (var item in Sequences)
                    switch (item)
                    {
                        case Sequence_T_v4 sequence:
                            writer.WriteStartElement("Sequence");
                            sequence.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (PostOperations is PermanentOperations_T postOperations)
            {
                writer.WriteStartElement(nameof(PostOperations));
                postOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PreOperations is PermanentOperations_T preOperations)
            {
                writer.WriteStartElement(nameof(PreOperations));
                preOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmsSettings is AlarmsSettings_T_v4 alarmsSettings)
            {
                writer.WriteStartElement(nameof(AlarmsSettings));
                alarmsSettings.WriteXml(writer);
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
    [XmlRoot("Graph", IsNullable = false)]
    public class Graph_T_v5 : Graph_T_v4
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Sequence":
                    var sequence = new Sequence_T_v5();
                    sequence.ReadXml(reader);
                    Sequences.Add(sequence);
                    break;
                case nameof(AlarmsSettings):
                    var alarmsSettings = new AlarmsSettings_T_v4();
                    alarmsSettings.ReadXml(reader);
                    AlarmsSettings = alarmsSettings;
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Sequences?.Count > 0)
                foreach (var item in Sequences)
                    switch (item)
                    {
                        case Sequence_T_v5 sequence:
                            writer.WriteStartElement("Sequence");
                            sequence.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (PostOperations is PermanentOperations_T postOperations)
            {
                writer.WriteStartElement(nameof(PostOperations));
                postOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PreOperations is PermanentOperations_T preOperations)
            {
                writer.WriteStartElement(nameof(PreOperations));
                preOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmsSettings is AlarmsSettings_T_v4 alarmsSettings)
            {
                writer.WriteStartElement(nameof(AlarmsSettings));
                alarmsSettings.WriteXml(writer);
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
    [XmlRoot("Graph", IsNullable = false)]
    public class Graph_T_v6 : Graph_T_v5
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Sequence":
                    var sequence = new Sequence_T_v6();
                    sequence.ReadXml(reader);
                    Sequences.Add(sequence);
                    break;
                case nameof(AlarmsSettings):
                    var alarmsSettings = new AlarmsSettings_T_v4();
                    alarmsSettings.ReadXml(reader);
                    AlarmsSettings = alarmsSettings;
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Sequences?.Count > 0)
                foreach (var item in Sequences)
                    switch (item)
                    {
                        case Sequence_T_v6 sequence:
                            writer.WriteStartElement("Sequence");
                            sequence.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (PostOperations is PermanentOperations_T postOperations)
            {
                writer.WriteStartElement(nameof(PostOperations));
                postOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (PreOperations is PermanentOperations_T preOperations)
            {
                writer.WriteStartElement(nameof(PreOperations));
                preOperations.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (AlarmsSettings is AlarmsSettings_T_v4 alarmsSettings)
            {
                writer.WriteStartElement(nameof(AlarmsSettings));
                alarmsSettings.WriteXml(writer);
                writer.WriteEndElement();
            }
        }
    }
}
