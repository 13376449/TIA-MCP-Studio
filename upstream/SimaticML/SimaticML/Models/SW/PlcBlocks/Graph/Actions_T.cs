using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface IActions : IEnumerable<IAction>
    {
        Common.IComment_T Title { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Actions", IsNullable = false)]
    public class Actions_T : ObjectBase, IActions
    {
        public Common.IComment_T Title { get; set; }

        [XmlElement("Action")]
        protected internal List<IAction> Actions { get; set; }
        public IAction this[int key] { get => Actions[key]; set => Actions[key] = value; }

        public IEnumerator<IAction> GetEnumerator()
        {
            if (Actions is null) yield break; 
            foreach (var action in Actions)
            {
                yield return action;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Title":
                    var title = new Common.Comment_T();
                    title.ReadXml(reader);
                    Title = title;
                    break;
                case "Action":
                    var action = new Action_T();
                    action.ReadXml(reader);
                    Actions.Add(action);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Title is Common.Comment_T title)
            {
                writer.WriteStartElement("Comment");
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Actions?.Count > 0)
                foreach (var item in Actions)
                    switch (item)
                    {
                        case Actions_T actions:
                            writer.WriteStartElement("Action");
                            actions.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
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
    [XmlRoot("Actions", IsNullable = false)]
    public class Actions_T_v2 : Actions_T, IActions
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Title":
                    var title = new Common.Comment_T_v2();
                    title.ReadXml(reader);
                    Title = title;
                    break;
                case "Action":
                    var action = new Action_T_v2();
                    action.ReadXml(reader);
                    Actions.Add(action);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {

        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement("Title");
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Actions?.Count > 0)
                foreach (var item in Actions)
                    switch (item)
                    {
                        case Actions_T_v2 actions: 
                            writer.WriteStartElement("Action");
                            actions.WriteXml(writer);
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
    [XmlRoot("Actions", IsNullable = false)]
    public class Actions_T_v4 : Actions_T_v2, IActions
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Action":
                    var action = new Action_T_v4();
                    action.ReadXml(reader);
                    Actions.Add(action);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {

        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement("Title");
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Actions?.Count > 0)
                foreach (var item in Actions)
                    switch (item)
                    {
                        case Actions_T_v4 actions:
                            writer.WriteStartElement("Action");
                            actions.WriteXml(writer);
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
    [XmlRoot("Actions", IsNullable = false)]
    public class Actions_T_v5 : Actions_T_v4, IActions
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Action":
                    var action = new Action_T_v5();
                    action.ReadXml(reader);
                    Actions.Add(action);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {

        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if(Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement("Title");
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Actions?.Count > 0)
                foreach (var item in Actions)
                    switch (item)
                    {
                        case Actions_T_v5 actions:
                            writer.WriteStartElement("Action");
                            actions.WriteXml(writer);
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
    [XmlRoot("Actions", IsNullable = false)]
    public class Actions_T_v6 : Actions_T_v5, IActions
    {
        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {

        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case "Action":
                    var action = new Action_T_v6();
                    action.ReadXml(reader);
                    Actions.Add(action);
                    break;

                default: base.ReadElements(reader); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {

        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement("Title");
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Actions?.Count > 0)
                foreach (var item in Actions)
                    switch (item)
                    {
                        case Actions_T_v6 actions:
                            writer.WriteStartElement("Action");
                            actions.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }
}
