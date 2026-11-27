using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.LADFBD
{
    public interface IFlgNet_T : IEnumerable<ObjectBase>
    {

    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD => SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("FlgNet", IsNullable = false)]
    internal class FlgNet_T : ObjectBase, IFlgNet_T
    {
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
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Labels":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "LabelDeclaration":
                                    var label = new CompileUnitCommon.LabelDeclaration_T();
                                    label.ReadXml(reader);
                                    Items.Add(label);
                                    break;
                            }
                        });
                    break;
                case "Access":
                    var access = new Access.Access_T();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Call":
                    var call = new Call_T();
                    call.ReadXml(reader);
                    Items.Add(call);
                    break;
                case "Part":
                    var part = new Part_T();
                    part.ReadXml(reader);
                    Items.Add(part);
                    break;
                case "Parts":
                    var parts = new Parts_T();
                    parts.ReadXml(reader);
                    Items.Add(parts);
                    break;
                case "Wires":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Wire":
                                    var wire = new Wire_T();
                                    wire.ReadXml(reader);
                                    Items.Add(wire);
                                    break;
                            }
                        });
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items.OfType<CompileUnitCommon.LabelDeclaration_T>().Any())
            {
                writer.WriteStartElement("Labels");
                foreach (var item in Items.OfType<CompileUnitCommon.LabelDeclaration_T>())
                {
                    writer.WriteStartElement("LabelDeclaration");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                {
                    switch (item)
                    {
                        case Access.Access_T access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Call_T call:
                            writer.WriteStartElement("Call");
                            call.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Part_T part:
                            writer.WriteStartElement("Part");
                            part.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parts_T parts:
                            writer.WriteStartElement("Parts");
                            parts.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
                }

            if (Items.OfType<Wire_T>().Any())
            {
                writer.WriteStartElement("Wires");
                foreach (var item in Items.OfType<Wire_T>())
                {
                    writer.WriteStartElement("Wire");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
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
    [XmlRoot("FlgNet", IsNullable = false)]
    internal class FlgNet_T_v2 : FlgNet_T, IFlgNet_T
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Labels":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "LabelDeclaration":
                                    var label = new CompileUnitCommon.LabelDeclaration_T_v2();
                                    label.ReadXml(reader);
                                    Items.Add(label);
                                    break;
                            }
                        });
                    break;
                case "Access":
                    var access = new Access.Access_T_v2();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Call":
                    var call = new Call_T_v2();
                    call.ReadXml(reader);
                    Items.Add(call);
                    break;
                case "Part":
                    var part = new Part_T_v2();
                    part.ReadXml(reader);
                    Items.Add(part);
                    break;
                case "Parts":
                    var parts = new Parts_T_v2();
                    parts.ReadXml(reader);
                    Items.Add(parts);
                    break;
                case "Wires":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Wire":
                                    var wire = new Wire_T();
                                    wire.ReadXml(reader);
                                    Items.Add(wire);
                                    break;
                            }
                        });
                    break;
                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items.OfType<CompileUnitCommon.LabelDeclaration_T_v2>().Any())
            {
                writer.WriteStartElement("Labels");
                foreach (var item in Items.OfType<CompileUnitCommon.LabelDeclaration_T_v2>())
                {
                    writer.WriteStartElement("LabelDeclaration");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                {
                    switch (item)
                    {
                        case Access.Access_T_v2 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Call_T_v2 call:
                            writer.WriteStartElement("Call");
                            call.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Part_T_v2 part:
                            writer.WriteStartElement("Part");
                            part.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parts_T_v2 parts:
                            writer.WriteStartElement("Parts");
                            parts.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
                }

            if (Items.OfType<Wire_T>().Any())
            {
                writer.WriteStartElement("Wires");
                foreach (var item in Items.OfType<Wire_T>())
                {
                    writer.WriteStartElement("Wire");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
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
    [XmlRoot("FlgNet", IsNullable = false)]
    internal class FlgNet_T_v3 : FlgNet_T_v2, IFlgNet_T
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Labels":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "LabelDeclaration":
                                    var label = new CompileUnitCommon.LabelDeclaration_T_v2();
                                    label.ReadXml(reader);
                                    Items.Add(label);
                                    break;
                            }
                        });
                    break;
                case "Access":
                    var access = new Access.Access_T_v3();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Call":
                    var call = new Call_T_v3();
                    call.ReadXml(reader);
                    Items.Add(call);
                    break;
                case "Part":
                    var part = new Part_T_v3();
                    part.ReadXml(reader);
                    Items.Add(part);
                    break;
                case "Parts":
                    var parts = new Parts_T_v3();
                    parts.ReadXml(reader);
                    Items.Add(parts);
                    break;
                case "Wires":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Wire":
                                    var wire = new Wire_T();
                                    wire.ReadXml(reader);
                                    Items.Add(wire);
                                    break;
                            }
                        });
                    break;
                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items.OfType<CompileUnitCommon.LabelDeclaration_T_v2>().Any())
            {
                writer.WriteStartElement("Labels");
                foreach (var item in Items.OfType<CompileUnitCommon.LabelDeclaration_T_v2>())
                {
                    writer.WriteStartElement("LabelDeclaration");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access.Access_T_v3 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Call_T_v3 call:
                            writer.WriteStartElement("Call");
                            call.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Part_T_v3 part:
                            writer.WriteStartElement("Part");
                            part.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parts_T_v3 parts:
                            writer.WriteStartElement("Parts");
                            parts.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }


            if (Items.OfType<Wire_T>().Any())
            {
                writer.WriteStartElement("Wires");
                foreach (var item in Items.OfType<Wire_T>())
                {
                    writer.WriteStartElement("Wire");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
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
    [XmlRoot("FlgNet", IsNullable = false)]
    internal class FlgNet_T_v4 : FlgNet_T_v3, IFlgNet_T
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Labels":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "LabelDeclaration":
                                    var label = new CompileUnitCommon.LabelDeclaration_T_v4();
                                    label.ReadXml(reader);
                                    Items.Add(label);
                                    break;
                            }
                        });
                    break;
                case "Access":
                    var access = new Access.Access_T_v4();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Call":
                    var call = new Call_T_v4();
                    call.ReadXml(reader);
                    Items.Add(call);
                    break;
                case "Part":
                    var part = new Part_T_v4();
                    part.ReadXml(reader);
                    Items.Add(part);
                    break;
                case "Parts":
                    var parts = new Parts_T_v4();
                    parts.ReadXml(reader);
                    Items.Add(parts);
                    break;
                case "Wires":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Wire":
                                    var wire = new Wire_T();
                                    wire.ReadXml(reader);
                                    Items.Add(wire);
                                    break;
                            }
                        });
                    break;
                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items.OfType<CompileUnitCommon.LabelDeclaration_T_v4>().Any())
            {
                writer.WriteStartElement("Labels");
                foreach (var item in Items.OfType<CompileUnitCommon.LabelDeclaration_T_v4>())
                {
                    writer.WriteStartElement("LabelDeclaration");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access.Access_T_v4 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Call_T_v4 call:
                            writer.WriteStartElement("Call");
                            call.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Part_T_v4 part:
                            writer.WriteStartElement("Part");
                            part.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parts_T_v4 parts:
                            writer.WriteStartElement("Parts");
                            parts.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Items.OfType<Wire_T>().Any())
            {
                writer.WriteStartElement("Wires");
                foreach (var item in Items.OfType<Wire_T>())
                {
                    writer.WriteStartElement("Wire");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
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
    [XmlRoot("FlgNet", IsNullable = false)]
    internal class FlgNet_T_v5 : FlgNet_T_v4, IFlgNet_T
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader) { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Labels":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "LabelDeclaration":
                                    var label = new CompileUnitCommon.LabelDeclaration_T_v4();
                                    label.ReadXml(reader);
                                    Items.Add(label);
                                    break;
                            }
                        });
                    break;
                case "Access":
                    var access = new Access.Access_T_v5();
                    access.ReadXml(reader);
                    Items.Add(access);
                    break;
                case "Call":
                    var call = new Call_T_v5();
                    call.ReadXml(reader);
                    Items.Add(call);
                    break;
                case "Part":
                    var part = new Part_T_v5();
                    part.ReadXml(reader);
                    Items.Add(part);
                    break;
                case "Parts":
                    var parts = new Parts_T_v5();
                    parts.ReadXml(reader);
                    Items.Add(parts);
                    break;
                case "Wires":
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Wire":
                                    var wire = new Wire_T();
                                    wire.ReadXml(reader);
                                    Items.Add(wire);
                                    break;
                            }
                        });
                    break;
                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer) { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items.OfType<CompileUnitCommon.LabelDeclaration_T_v4>().Any())
            {
                writer.WriteStartElement("Labels");
                foreach (var item in Items.OfType<CompileUnitCommon.LabelDeclaration_T_v4>())
                {
                    writer.WriteStartElement("LabelDeclaration");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Items?.Count > 0)
                foreach (var item in Items)
                    switch (item)
                    {
                        case Access.Access_T_v5 access:
                            writer.WriteStartElement("Access");
                            access.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Call_T_v5 call:
                            writer.WriteStartElement("Call");
                            call.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Part_T_v5 part:
                            writer.WriteStartElement("Part");
                            part.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Parts_T_v5 parts:
                            writer.WriteStartElement("Parts");
                            parts.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            if (Items.OfType<Wire_T>().Any())
            {
                writer.WriteStartElement("Wires");
                foreach (var item in Items.OfType<Wire_T>())
                {
                    writer.WriteStartElement("Wire");
                    item.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }
        }
    }
}
