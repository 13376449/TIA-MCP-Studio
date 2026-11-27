using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

using SimaticML.SW.Common;

namespace SimaticML.SW.PlcBlocks.LADFBD
{
    public interface IParts_T : IEnumerable<ObjectBase>
    {
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.LADFBD => SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + </item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Parts", IsNullable = false)]
    public class Parts_T : ObjectBase, IParts_T
    {
        //[XmlElement("Access", typeof(Access.Access_T))]
        //[XmlElement("Call", typeof(Call_T))]
        //[XmlElement("Part", typeof(Part_T))]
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
        { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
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
    [XmlRoot("Parts", IsNullable = false)]
    public class Parts_T_v2 : Parts_T, IParts_T
    {
        //[XmlElement("Access", typeof(Access.Access_T_v2))]
        //[XmlElement("Call", typeof(Call_T_v2))]
        //[XmlElement("Part", typeof(Part_T_v2))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        { }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Items?.Count > 0)
                foreach (var item in Items)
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
    [XmlRoot("Parts", IsNullable = false)]
    public class Parts_T_v3 : Parts_T_v2, IParts_T
    {
        //[XmlElement("Access", typeof(Access.Access_T_v3))]
        //[XmlElement("Call", typeof(Call_T_v3))]
        //[XmlElement("Part", typeof(Part_T_v3))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        { }

        protected internal override void WriteElements(XmlWriter writer)
        {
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
    [XmlRoot("Parts", IsNullable = false)]
    public class Parts_T_v4 : Parts_T_v2, IParts_T
    {
        //[XmlElement("Access", typeof(Access.Access_T_v4))]
        //[XmlElement("Call", typeof(Call_T_v4))]
        //[XmlElement("Part", typeof(Part_T_v4))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        { }

        protected internal override void WriteElements(XmlWriter writer)
        {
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
    [XmlRoot("Parts", IsNullable = false)]
    public class Parts_T_v5 : Parts_T_v4, IParts_T
    {
        //[XmlElement("Access", typeof(Access.Access_T_v5))]
        //[XmlElement("Call", typeof(Call_T_v5))]
        //[XmlElement("Part", typeof(Part_T_v5))]

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        { }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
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

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        { }

        protected internal override void WriteElements(XmlWriter writer)
        {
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
                    }
        }
    }
}
