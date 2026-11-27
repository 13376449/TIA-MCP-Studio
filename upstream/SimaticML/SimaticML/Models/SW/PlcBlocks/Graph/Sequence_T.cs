using System;
using System.Collections.Generic;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Graph
{
    public interface ISequence
    {
        Common.IComment_T Title { get; set; }
        Common.IComment_T Comment { get; set; }
        List<IStep> Steps { get; set; }
        List<ITransition> Transitions { get; set; }
        List<IBranch> Branches { get; set; }
        List<IConnection> Connections { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.Graph => SW.PlcBlocks.LADFBD + SW.PlcBlocks.CompileUnitCommon + SW.PlcBlocks.Access + SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Sequence", IsNullable = false)]
    public class Sequence_T : ObjectBase, ISequence
    {
        public Common.IComment_T Title { get; set; }

        public Common.IComment_T Comment { get; set; }

        [XmlArray("Steps")]
        [XmlArrayItem("Step", typeof(Step_T))]
        public List<IStep> Steps { get; set; }

        [XmlArray("Transitions")]
        [XmlArrayItem("Transition", typeof(Transition_T))]
        public List<ITransition> Transitions { get; set; }

        [XmlArray("Branches")]
        [XmlArrayItem("Branch", typeof(Branch_T))]
        public List<IBranch> Branches { get; set; }

        [XmlArray("Connections")]
        [XmlArrayItem("Connection", typeof(Connection_T))]
        public List<IConnection> Connections { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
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
                case nameof(Comment):
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(Steps):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Step":
                                    var step = new Step_T();
                                    step.ReadXml(reader);
                                    Steps.Add(step);
                                    break;
                            }
                        });
                    break;
                case nameof(Transitions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Transition":
                                    var transition = new Transition_T();
                                    transition.ReadXml(reader);
                                    Transitions.Add(transition);
                                    break;
                            }
                        });
                    break;
                case nameof(Branches):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Branch":
                                    var branch = new Branch_T();
                                    branch.ReadXml(reader);
                                    Branches.Add(branch);
                                    break;
                            }
                        });
                    break;
                case nameof(Connections):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Connection":
                                    var connexion = new Connection_T();
                                    connexion.ReadXml(reader);
                                    Connections.Add(connexion);
                                    break;
                            }
                        });
                    break;
                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (Title is Common.Comment_T title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Steps?.Count > 0)
            {
                writer.WriteStartElement(nameof(Steps));
                foreach (var step in Steps.OfType<Step_T>())
                {
                    writer.WriteStartElement("Step");
                    step.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Transitions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Transitions));
                foreach (var transi in Transitions.OfType<Transition_T>())
                {
                    writer.WriteStartElement("Transition");
                    transi.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Branches?.Count > 0)
            {
                writer.WriteStartElement(nameof(Branches));
                foreach (var br in Branches.OfType<Branch_T>())
                {
                    writer.WriteStartElement("Branch");
                    br.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Connections?.Count > 0)
            {
                writer.WriteStartElement(nameof(Connections));
                foreach (var connection in Connections.OfType<Connection_T>())
                {
                    writer.WriteStartElement("Connection");
                    connection.WriteXml(writer);
                    writer.WriteEndElement();
                }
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
    [XmlRoot("Sequence", IsNullable = false)]
    public class Sequence_T_v2 : Sequence_T, ISequence
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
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
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(Steps):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Step":
                                    var step = new Step_T_v2();
                                    step.ReadXml(reader);
                                    Steps.Add(step);
                                    break;
                            }
                        });
                    break;
                case nameof(Transitions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Transition":
                                    var transition = new Transition_T_v2();
                                    transition.ReadXml(reader);
                                    Transitions.Add(transition);
                                    break;
                            }
                        });
                    break;
                case nameof(Branches):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Branch":
                                    var branch = new Branch_T();
                                    branch.ReadXml(reader);
                                    Branches.Add(branch);
                                    break;
                            }
                        });
                    break;
                case nameof(Connections):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Connection":
                                    var connexion = new Connection_T();
                                    connexion.ReadXml(reader);
                                    Connections.Add(connexion);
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            { 
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Steps?.Count > 0)
            {
                writer.WriteStartElement(nameof(Steps));
                foreach (var step in Steps.OfType<Step_T_v2>())
                {
                    writer.WriteStartElement("Step");
                    step.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Transitions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Transitions));
                foreach (var transi in Transitions.OfType<Transition_T_v2>())
                {
                    writer.WriteStartElement("Transition");
                    transi.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Branches?.Count > 0)
            {
                writer.WriteStartElement(nameof(Branches));
                foreach (var br in Branches.OfType<Branch_T>())
                {
                    writer.WriteStartElement("Branch");
                    br.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Connections?.Count > 0)
            {
                writer.WriteStartElement(nameof(Connections));
                foreach (var connection in Connections.OfType<Connection_T>())
                {
                    writer.WriteStartElement("Connection");
                    connection.WriteXml(writer);
                    writer.WriteEndElement();
                }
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
    [XmlRoot("Sequence", IsNullable = false)]
    public class Sequence_T_v4 : Sequence_T_v2, ISequence
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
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
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(Steps):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Step":
                                    var step = new Step_T_v4();
                                    step.ReadXml(reader);
                                    Steps.Add(step);
                                    break;
                            }
                        });
                    break;
                case nameof(Transitions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Transition":
                                    var transition = new Transition_T_v4();
                                    transition.ReadXml(reader);
                                    Transitions.Add(transition);
                                    break;
                            }
                        });
                    break;
                case nameof(Branches):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Branch":
                                    var branch = new Branch_T();
                                    branch.ReadXml(reader);
                                    Branches.Add(branch);
                                    break;
                            }
                        });
                    break;
                case nameof(Connections):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Connection":
                                    var connexion = new Connection_T();
                                    connexion.ReadXml(reader);
                                    Connections.Add(connexion);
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer); 
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Steps?.Count > 0)
            {
                writer.WriteStartElement(nameof(Steps));
                foreach (var step in Steps.OfType<Step_T_v4>())
                {
                    writer.WriteStartElement("Step");
                    step.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Transitions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Transitions));
                foreach (var transi in Transitions.OfType<Transition_T_v4>())
                {
                    writer.WriteStartElement("Transition");
                    transi.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Branches?.Count > 0)
            {
                writer.WriteStartElement(nameof(Branches));
                foreach (var br in Branches.OfType<Branch_T>())
                {
                    writer.WriteStartElement("Branch");
                    br.WriteXml(writer);
                    writer.WriteEndElement();
                }

                writer.WriteEndElement();
            }

            if (Connections?.Count > 0)
            {
                writer.WriteStartElement(nameof(Connections));
                foreach (var connection in Connections.OfType<Connection_T>())
                {
                    writer.WriteStartElement("Connection");
                    connection.WriteXml(writer);
                    writer.WriteEndElement();
                }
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
    [XmlRoot("Sequence", IsNullable = false)]
    public class Sequence_T_v5 : Sequence_T_v4, ISequence
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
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
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(Steps):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Step":
                                    var step = new Step_T_v5();
                                    step.ReadXml(reader);
                                    Steps.Add(step);
                                    break;
                            }
                        });
                    break;
                case nameof(Transitions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Transition":
                                    var transition = new Transition_T_v5();
                                    transition.ReadXml(reader);
                                    Transitions.Add(transition);
                                    break;
                            }
                        });
                    break;
                case nameof(Branches):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Branch":
                                    var branch = new Branch_T();
                                    branch.ReadXml(reader);
                                    Branches.Add(branch);
                                    break;
                            }
                        });
                    break;
                case nameof(Connections):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Connection":
                                    var connexion = new Connection_T();
                                    connexion.ReadXml(reader);
                                    Connections.Add(connexion);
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Steps?.Count > 0)
            {
                writer.WriteStartElement(nameof(Steps));
                foreach (var step in Steps.OfType<Step_T_v5>())
                {
                    writer.WriteStartElement("Step");
                    step.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Transitions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Transitions));
                foreach (var transi in Transitions.OfType<Transition_T_v5>())
                {
                    writer.WriteStartElement("Transition");
                    transi.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Branches?.Count > 0)
            {
                writer.WriteStartElement(nameof(Branches));
                foreach (var br in Branches.OfType<Branch_T>())
                {
                    writer.WriteStartElement("Branch");
                    br.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Connections?.Count > 0)
            {
                writer.WriteStartElement(nameof(Connections));
                foreach (var connection in Connections.OfType<Connection_T>())
                {
                    writer.WriteStartElement("Connection");
                    connection.WriteXml(writer);
                    writer.WriteEndElement();
                }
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
    [XmlRoot("Sequence", IsNullable = false)]
    public class Sequence_T_v6 : Sequence_T_v5, ISequence
    {
        protected internal override void ReadAttributes(XmlReader reader)
        {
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
                case nameof(Comment):
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comment = comment;
                    break;
                case nameof(Steps):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Step":
                                    var step = new Step_T_v6();
                                    step.ReadXml(reader);
                                    Steps.Add(step);
                                    break;
                            }
                        });
                    break;
                case nameof(Transitions):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Transition":
                                    var transition = new Transition_T_v6();
                                    transition.ReadXml(reader);
                                    Transitions.Add(transition);
                                    break;
                            }
                        });
                    break;
                case nameof(Branches):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Branch":
                                    var branch = new Branch_T();
                                    branch.ReadXml(reader);
                                    Branches.Add(branch);
                                    break;
                            }
                        });
                    break;
                case nameof(Connections):
                    ReadEnumerations(reader,
                        () => { },
                        () =>
                        {
                            switch (reader.Name)
                            {
                                case "Connection":
                                    var connexion = new Connection_T();
                                    connexion.ReadXml(reader);
                                    Connections.Add(connexion);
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
            if (Title is Common.Comment_T_v2 title)
            {
                writer.WriteStartElement(nameof(Title));
                title.WriteXml(writer); 
                writer.WriteEndElement();
            }

            if (Comment is Common.Comment_T_v2 comment)
            {
                writer.WriteStartElement(nameof(Comment));
                comment.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Steps?.Count > 0)
            {
                writer.WriteStartElement(nameof(Steps));
                foreach (var step in Steps.OfType<Step_T_v6>())
                {
                    writer.WriteStartElement("Step");
                    step.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Transitions?.Count > 0)
            {
                writer.WriteStartElement(nameof(Transitions));
                foreach (var transi in Transitions.OfType<Transition_T_v6>())
                {
                    writer.WriteStartElement("Transition");
                    transi.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Branches?.Count > 0)
            {
                writer.WriteStartElement(nameof(Branches));
                foreach (var br in Branches.OfType<Branch_T>())
                {
                    writer.WriteStartElement("Branch");
                    br.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }

            if (Connections?.Count > 0)
            {
                writer.WriteStartElement(nameof(Connections));
                foreach (var connection in Connections.OfType<Connection_T>())
                {
                    writer.WriteStartElement("Connection");
                    connection.WriteXml(writer);
                    writer.WriteEndElement();
                }
                writer.WriteEndElement();
            }
        }
    }
}
