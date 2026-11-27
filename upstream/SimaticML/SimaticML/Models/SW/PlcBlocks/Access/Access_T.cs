using System;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.Access
{
    public interface IAccess_T
    {
        /// <summary>
        /// for NumBLs. NumBLs is informative. Not for LAD/FBD.
        /// </summary>
        Common.IIntegerAttribute IntegerAttribute { get; set; }
        ObjectBase Item { get; set; }
        List<Common.IComment> Comments { get; set; }
        Scope_TE Scope { get; set; }
        /// <summary>
        /// Not allowed in STL
        /// </summary>
        int? UId { get; set; }
    }

    public interface IAccess_T_v2 : IAccess_T
    {
        new Scope_TE_v2 Scope { get; set; }
    }

    public interface IAccess_T_v5 : IAccess_T_v2
    {
        new Scope_TE_v5 Scope { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access => SW.Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Access", IsNullable = false)]
    public class Access_T : ObjectBase, IAccess_T
    {
        /// <summary>
        /// for NumBLs. NumBLs is informative. Not for LAD/FBD.
        /// </summary>
        public Common.IIntegerAttribute IntegerAttribute { get; set; }

        //[XmlElement("Address", typeof(Address_T))]              // for absolute addresses
        //[XmlElement("CallInfo", typeof(CallInfo_T))]              // call of a user block. Not in Graph ActionList.
        //[XmlElement("Constant", typeof(Constant_T))]
        //[XmlElement("Expression", typeof(Expression_T))]        // SCL specific
        //[XmlElement("Indirect", typeof(Indirect_T))]            // STL specific
        //[XmlElement("Instruction", typeof(Instruction_T))]      // call of an instruction. Not for LAD/FBD, Graph ActionList.
        //[XmlElement("Label", typeof(Label_T))]
        //[XmlElement("Statusword", typeof(Statusword_T))]
        //[XmlElement("Symbol", typeof(Symbol_T))]
        public ObjectBase Item { get; set; }

        public List<Common.IComment> Comments { get; set; }

        [XmlAttribute]
        public Scope_TE Scope { get; set; }

        /// <summary>
        /// Not allowed in STL
        /// </summary>
        [XmlAttribute]
        public int? UId { get; set; } = null;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Scope):
                    Enum.TryParse<Scope_TE>(reader.ReadContentAsString(), out var scope);
                    Scope = scope;
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    var integerAttribute = new Common.IntegerAttribute_T();
                    integerAttribute.ReadXml(reader);
                    IntegerAttribute = integerAttribute;
                    break;

                case "Comment":
                    var comment = new Common.Comment_T();
                    comment.ReadXml(reader);
                    Comments.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T();
                    lineComment.ReadXml(reader);
                    Comments.Add(lineComment);
                    break;

                case "Address":
                    var address = new Address_T();
                    address.ReadXml(reader);
                    Item = address;
                    break;
                case "CallInfo":
                    var callInfo = new CallInfo_T();
                    callInfo.ReadXml(reader);
                    Item = callInfo;
                    break;
                case "Constant":
                    var startValue = new Constant_T();
                    startValue.ReadXml(reader);
                    Item = startValue;
                    break;
                case "Expression":
                    var expression = new Expression_T();
                    expression.ReadXml(reader);
                    Item = expression;
                    break;
                case "Indirect":
                    var indirect = new Indirect_T();
                    indirect.ReadXml(reader);
                    Item = indirect;
                    break;
                case "Instruction":
                    var instruction = new Instruction_T();
                    instruction.ReadXml(reader);
                    Item = instruction;
                    break;
                case "Label":
                    var label = new Label_T();
                    label.ReadXml(reader);
                    Item = label;
                    break;
                case "Statusword":
                    var statusword = new Statusword_T();
                    statusword.ReadXml(reader);
                    Item = statusword;
                    break;
                case "Symbol":
                    var symbol = new Symbol_T();
                    symbol.ReadXml(reader);
                    Item = symbol;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Scope), Scope.ToString());
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is Common.IntegerAttribute_T intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            switch (Item)
            {
                case Address_T address:
                    writer.WriteStartElement("Address");
                    address.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case CallInfo_T callInfo:
                    writer.WriteStartElement("CallInfo");
                    callInfo.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Constant_T constant:
                    writer.WriteStartElement("Constant");
                    constant.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Expression_T expression:
                    writer.WriteStartElement("Expression");
                    expression.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Indirect_T indirect:
                    writer.WriteStartElement("Indirect");
                    indirect.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Instruction_T instruction:
                    writer.WriteStartElement("Instruction");
                    instruction.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Label_T label:
                    writer.WriteStartElement("Label");
                    label.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Statusword_T statusword:
                    writer.WriteStartElement("Statusword");
                    statusword.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Symbol_T symbol:
                    writer.WriteStartElement("Symbol");
                    symbol.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
            }

            if(Comments?.Count > 0)
                foreach (var item in Comments)
                    switch (item)
                    {
                        case Common.Comment_T comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v2 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Access", IsNullable = false)]
    public class Access_T_v2 : Access_T, IAccess_T_v2
    {
        /// <summary>
        /// for NumBLs. NumBLs is informative. Not for LAD/FBD.
        /// </summary>
        public new Common.IntegerAttribute_T_v2 IntegerAttribute { get; set; }

        //[XmlElement("Address", typeof(Address_T_v2))]              // for absolute addresses
        //[XmlElement("CallInfo", typeof(CallInfo_T_v2))]              // call of a user block. Not in Graph ActionList.
        //[XmlElement("Constant", typeof(Constant_T_v2))]
        //[XmlElement("Expression", typeof(Expression_T_v2))]        // SCL specific
        //[XmlElement("Indirect", typeof(Indirect_T_v2))]            // STL specific
        //[XmlElement("Instruction", typeof(Instruction_T_v2))]      // call of an instruction. Not for LAD/FBD, Graph ActionList.
        //[XmlElement("Label", typeof(Label_T_v2))]
        //[XmlElement("Statusword", typeof(Statusword_T))]
        //[XmlElement("Symbol", typeof(Symbol_T_v2))]
        //[XmlElement("DataType", typeof(DataType_T))]
        //[XmlElement("PredefinedVariable", typeof(PredefinedVariable_T))] // Only in SCL
        //[XmlElement("Reference", typeof(Reference_T))]


        [XmlAttribute]
        public new Scope_TE_v2 Scope { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    IntegerAttribute = new Common.IntegerAttribute_T_v2();
                    IntegerAttribute.ReadXml(reader);
                    break;

                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Comments.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comments.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v2();
                    lineComment.ReadXml(reader);
                    Comments.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Comments.Add(newLine);
                    break;

                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Item = address;
                    break;
                case "CallInfo":
                    var callInfo = new CallInfo_T_v2();
                    callInfo.ReadXml(reader);
                    Item = callInfo;
                    break;
                case "Constant":
                    var startValue = new Constant_T_v2();
                    startValue.ReadXml(reader);
                    Item = startValue;
                    break;
                case "Expression":
                    var expression = new Expression_T_v2();
                    expression.ReadXml(reader);
                    Item = expression;
                    break;
                case "Indirect":
                    var indirect = new Indirect_T_v2();
                    indirect.ReadXml(reader);
                    Item = indirect;
                    break;
                case "Instruction":
                    var instruction = new Instruction_T_v2();
                    instruction.ReadXml(reader);
                    Item = instruction;
                    break;
                case "Label":
                    var label = new Label_T_v2();
                    label.ReadXml(reader);
                    Item = label;
                    break;
                case "Statusword":
                    var statusword = new Statusword_T();
                    statusword.ReadXml(reader);
                    Item = statusword;
                    break;
                case "Symbol":
                    var symbol = new Symbol_T_v2();
                    symbol.ReadXml(reader);
                    Item = symbol;
                    break;
                case "DataType":
                    var dataType = new DataType_T();
                    dataType.ReadXml(reader);
                    Item = dataType;
                    break;
                case "PredefinedVariable":
                    var predefinedVariable = new PredefinedVariable_T();
                    predefinedVariable.ReadXml(reader);
                    Item = predefinedVariable;
                    break;
                case "Reference":
                    var reference = new Reference_T();
                    reference.ReadXml(reader);
                    Item = reference;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comments?.Count > 0)
                foreach (var item in Comments)
                    switch (item)
                    {
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v2 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            switch (Item)
            {
                case Address_T_v2 address:
                    writer.WriteStartElement("Address");
                    address.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case CallInfo_T_v2 callInfo:
                    writer.WriteStartElement("CallInfo");
                    callInfo.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Constant_T_v2 constant:
                    writer.WriteStartElement("Constant");
                    constant.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Expression_T_v2 expression:
                    writer.WriteStartElement("Expression");
                    expression.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Indirect_T_v2 indirect:
                    writer.WriteStartElement("Indirect");
                    indirect.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Instruction_T_v2 instruction:
                    writer.WriteStartElement("Instruction");
                    instruction.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Label_T_v2 label:
                    writer.WriteStartElement("Label");
                    label.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Statusword_T statusword:
                    writer.WriteStartElement("Statusword");
                    statusword.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Symbol_T_v2 symbol:
                    writer.WriteStartElement("Symbol");
                    symbol.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case DataType_T dataType:
                    writer.WriteStartElement("DataType");
                    dataType.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case PredefinedVariable_T predefinedVariable:
                    writer.WriteStartElement("PredefinedVariable");
                    predefinedVariable.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Reference_T reference:
                    writer.WriteStartElement("Reference");
                    reference.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v3 => SW.Common_v2</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Access", IsNullable = false)]
    public class Access_T_v3 : Access_T_v2, IAccess_T_v2
    {
        //[XmlElement("Address", typeof(Address_T_v2))]              // for absolute addresses
        //[XmlElement("CallInfo", typeof(CallInfo_T_v3))]              // call of a user block. Not in Graph ActionList.
        //[XmlElement("Constant", typeof(Constant_T_v2))]
        //[XmlElement("Expression", typeof(Expression_T_v3))]        // SCL specific
        //[XmlElement("Indirect", typeof(Indirect_T_v3))]            // STL specific
        //[XmlElement("Instruction", typeof(Instruction_T_v3))]      // call of an instruction. Not for LAD/FBD, Graph ActionList.
        //[XmlElement("Label", typeof(Label_T_v2))]
        //[XmlElement("Statusword", typeof(Statusword_T))]
        //[XmlElement("Symbol", typeof(Symbol_T_v2))]
        //[XmlElement("DataType", typeof(DataType_T))]
        //[XmlElement("PredefinedVariable", typeof(PredefinedVariable_T))] // Only in SCL
        //[XmlElement("Reference", typeof(Reference_T_v3))]

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    IntegerAttribute = new Common.IntegerAttribute_T_v2();
                    IntegerAttribute.ReadXml(reader);
                    break;

                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Comments.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comments.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v2();
                    lineComment.ReadXml(reader);
                    Comments.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Comments.Add(newLine);
                    break;

                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Item = address;
                    break;
                case "CallInfo":
                    var callInfo = new CallInfo_T_v3();
                    callInfo.ReadXml(reader);
                    Item = callInfo;
                    break;
                case "Constant":
                    var startValue = new Constant_T_v2();
                    startValue.ReadXml(reader);
                    Item = startValue;
                    break;
                case "Expression":
                    var expression = new Expression_T_v3();
                    expression.ReadXml(reader);
                    Item = expression;
                    break;
                case "Indirect":
                    var indirect = new Indirect_T_v3();
                    indirect.ReadXml(reader);
                    Item = indirect;
                    break;
                case "Instruction":
                    var instruction = new Instruction_T_v3();
                    instruction.ReadXml(reader);
                    Item = instruction;
                    break;
                case "Label":
                    var label = new Label_T_v2();
                    label.ReadXml(reader);
                    Item = label;
                    break;
                case "Statusword":
                    var statusword = new Statusword_T();
                    statusword.ReadXml(reader);
                    Item = statusword;
                    break;
                case "Symbol":
                    var symbol = new Symbol_T_v2();
                    symbol.ReadXml(reader);
                    Item = symbol;
                    break;
                case "DataType":
                    var dataType = new DataType_T();
                    dataType.ReadXml(reader);
                    Item = dataType;
                    break;
                case "PredefinedVariable":
                    var predefinedVariable = new PredefinedVariable_T();
                    predefinedVariable.ReadXml(reader);
                    Item = predefinedVariable;
                    break;
                case "Reference":
                    var reference = new Reference_T();
                    reference.ReadXml(reader);
                    Item = reference;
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
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            if (Comments?.Count > 0)
                foreach (var item in Comments)
                    switch (item)
                    {
                        case Common.Blank_T blank:
                            writer.WriteStartElement("Blank");
                            blank.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.Comment_T_v2 comment:
                            writer.WriteStartElement("Comment");
                            comment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.LineComment_T_v2 lineComment:
                            writer.WriteStartElement("LineComment");
                            lineComment.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                        case Common.NewLine_T newLine:
                            writer.WriteStartElement("NewLine");
                            newLine.WriteXml(writer);
                            writer.WriteEndElement();
                            break;
                    }

            switch (Item)
            {
                case Address_T_v2 address:
                    writer.WriteStartElement("Address");
                    address.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case CallInfo_T_v3 callInfo:
                    writer.WriteStartElement("CallInfo");
                    callInfo.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Constant_T_v2 constant:
                    writer.WriteStartElement("Constant");
                    constant.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Expression_T_v3 expression:
                    writer.WriteStartElement("Expression");
                    expression.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Indirect_T_v3 indirect:
                    writer.WriteStartElement("Indirect");
                    indirect.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Instruction_T_v3 instruction:
                    writer.WriteStartElement("Instruction");
                    instruction.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Label_T_v2 label:
                    writer.WriteStartElement("Label");
                    label.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Statusword_T statusword:
                    writer.WriteStartElement("Statusword");
                    statusword.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Symbol_T_v2 symbol:
                    writer.WriteStartElement("Symbol");
                    symbol.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case DataType_T dataType:
                    writer.WriteStartElement("DataType");
                    dataType.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case PredefinedVariable_T predefinedVariable:
                    writer.WriteStartElement("PredefinedVariable");
                    predefinedVariable.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Reference_T reference:
                    writer.WriteStartElement("Reference");
                    reference.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v4 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Access", IsNullable = false)]
    public class Access_T_v4 : Access_T_v3, IAccess_T_v2
    {
        //[XmlElement("Address", typeof(Address_T_v2))]              // for absolute addresses
        //[XmlElement("CallInfo", typeof(CallInfo_T_v4))]              // call of a user block. Not in Graph ActionList.
        //[XmlElement("Constant", typeof(Constant_T_v2))]
        //[XmlElement("Expression", typeof(Expression_T_v4))]        // SCL specific
        //[XmlElement("Indirect", typeof(Indirect_T_v4))]            // STL specific
        //[XmlElement("Instruction", typeof(Instruction_T_v4))]      // call of an instruction. Not for LAD/FBD, Graph ActionList.
        //[XmlElement("Label", typeof(Label_T_v4))]
        //[XmlElement("Statusword", typeof(Statusword_T))]
        //[XmlElement("Symbol", typeof(Symbol_T_v4))]
        //[XmlElement("DataType", typeof(DataType_T))]
        //[XmlElement("PredefinedVariable", typeof(PredefinedVariable_T))] // Only in SCL
        //[XmlElement("Reference", typeof(Reference_T_v4))]

        protected internal override void ReadAttributes(XmlReader reader)
        {
            base.ReadAttributes(reader);
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    IntegerAttribute = new Common.IntegerAttribute_T_v2();
                    IntegerAttribute.ReadXml(reader);
                    break;

                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Comments.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comments.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v3();
                    lineComment.ReadXml(reader);
                    Comments.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Comments.Add(newLine);
                    break;

                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Item = address;
                    break;
                case "CallInfo":
                    var callInfo = new CallInfo_T_v4();
                    callInfo.ReadXml(reader);
                    Item = callInfo;
                    break;
                case "Constant":
                    var startValue = new Constant_T_v2();
                    startValue.ReadXml(reader);
                    Item = startValue;
                    break;
                case "Expression":
                    var expression = new Expression_T_v4();
                    expression.ReadXml(reader);
                    Item = expression;
                    break;
                case "Indirect":
                    var indirect = new Indirect_T_v4();
                    indirect.ReadXml(reader);
                    Item = indirect;
                    break;
                case "Instruction":
                    var instruction = new Instruction_T_v4();
                    instruction.ReadXml(reader);
                    Item = instruction;
                    break;
                case "Label":
                    var label = new Label_T_v4();
                    label.ReadXml(reader);
                    Item = label;
                    break;
                case "Statusword":
                    var statusword = new Statusword_T();
                    statusword.ReadXml(reader);
                    Item = statusword;
                    break;
                case "Symbol":
                    var symbol = new Symbol_T_v4();
                    symbol.ReadXml(reader);
                    Item = symbol;
                    break;
                case "DataType":
                    var dataType = new DataType_T();
                    dataType.ReadXml(reader);
                    Item = dataType;
                    break;
                case "PredefinedVariable":
                    var predefinedVariable = new PredefinedVariable_T();
                    predefinedVariable.ReadXml(reader);
                    Item = predefinedVariable;
                    break;
                case "Reference":
                    var reference = new Reference_T_v4();
                    reference.ReadXml(reader);
                    Item = reference;
                    break;

                default:
                    reader.Skip();
                    break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            base.WriteAttributes(writer);
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            switch (Item)
            {
                case Address_T_v2 address:
                    writer.WriteStartElement("Address");
                    address.WriteXml(writer); 
                    writer.WriteEndElement();
                    break;
                case CallInfo_T_v4 callInfo:
                    writer.WriteStartElement("CallInfo");
                    callInfo.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Constant_T_v2 constant:
                    writer.WriteStartElement("Constant");
                    constant.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Expression_T_v4 expression:
                    writer.WriteStartElement("Expression");
                    expression.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Indirect_T_v4 indirect:
                    writer.WriteStartElement("Indirect");
                    indirect.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Instruction_T_v4 instruction:
                    writer.WriteStartElement("Instruction");
                    instruction.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Label_T_v4 label:
                    writer.WriteStartElement("Label");
                    label.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Statusword_T statusword:
                    writer.WriteStartElement("Statusword");
                    statusword.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Symbol_T_v4 symbol:
                    writer.WriteStartElement("Symbol");
                    symbol.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case DataType_T dataType:
                    writer.WriteStartElement("DataType");
                    dataType.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case PredefinedVariable_T predefinedVariable:
                    writer.WriteStartElement("PredefinedVariable");
                    predefinedVariable.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Reference_T_v4 reference:
                    writer.WriteStartElement("Reference");
                    reference.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
            }

            foreach (var item in Comments)
            {
                switch (item)
                {
                    case Common.Blank_T blank:
                        writer.WriteStartElement("Blank");
                        blank.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.Comment_T_v2 comment:
                        writer.WriteStartElement("Comment");
                        comment.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.LineComment_T_v3 lineComment:
                        writer.WriteStartElement("LineComment");
                        lineComment.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.NewLine_T newLine:
                        writer.WriteStartElement("NewLine");
                        newLine.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                }
            }
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_PlcBlocks_Access_v5 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("Access", IsNullable = false)]
    public class Access_T_v5 : Access_T_v4, IAccess_T_v5
    {
        //[XmlElement("Address", typeof(Address_T_v2))]              // for absolute addresses
        //[XmlElement("CallInfo", typeof(CallInfo_T_v5))]              // call of a user block. Not in Graph ActionList.
        //[XmlElement("Constant", typeof(Constant_T_v2))]
        //[XmlElement("Expression", typeof(Expression_T_v5))]        // SCL specific
        //[XmlElement("Indirect", typeof(Indirect_T_v5))]            // STL specific
        //[XmlElement("Instruction", typeof(Instruction_T_v5))]      // call of an instruction. Not for LAD/FBD, Graph ActionList.
        //[XmlElement("Label", typeof(Label_T_v4))]
        //[XmlElement("Statusword", typeof(Statusword_T))]
        //[XmlElement("Symbol", typeof(Symbol_T_v5))]
        //[XmlElement("DataType", typeof(DataType_T))]
        //[XmlElement("PredefinedVariable", typeof(PredefinedVariable_T))] // Only in SCL
        //[XmlElement("Reference", typeof(Reference_T_v5))]

        [XmlAttribute]
        public new Scope_TE_v5 Scope { get; set; }

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Scope):
                    Enum.TryParse<Scope_TE_v5>(reader.ReadContentAsString(), out var scope);
                    Scope = scope;
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(IntegerAttribute):
                    IntegerAttribute = new Common.IntegerAttribute_T_v2();
                    IntegerAttribute.ReadXml(reader);
                    break;

                case "Blank":
                    var blank = new Common.Blank_T();
                    blank.ReadXml(reader);
                    Comments.Add(blank);
                    break;
                case "Comment":
                    var comment = new Common.Comment_T_v2();
                    comment.ReadXml(reader);
                    Comments.Add(comment);
                    break;
                case "LineComment":
                    var lineComment = new Common.LineComment_T_v3();
                    lineComment.ReadXml(reader);
                    Comments.Add(lineComment);
                    break;
                case "NewLine":
                    var newLine = new Common.NewLine_T();
                    newLine.ReadXml(reader);
                    Comments.Add(newLine);
                    break;

                case "Address":
                    var address = new Address_T_v2();
                    address.ReadXml(reader);
                    Item = address;
                    break;
                case "CallInfo":
                    var callInfo = new CallInfo_T_v5();
                    callInfo.ReadXml(reader);
                    Item = callInfo;
                    break;
                case "Constant":
                    var startValue = new Constant_T_v2();
                    startValue.ReadXml(reader);
                    Item = startValue;
                    break;
                case "Expression":
                    var expression = new Expression_T_v5();
                    expression.ReadXml(reader);
                    Item = expression;
                    break;
                case "Indirect":
                    var indirect = new Indirect_T_v5();
                    indirect.ReadXml(reader);
                    Item = indirect;
                    break;
                case "Instruction":
                    var instruction = new Instruction_T_v5();
                    instruction.ReadXml(reader);
                    Item = instruction;
                    break;
                case "Label":
                    var label = new Label_T_v4();
                    label.ReadXml(reader);
                    Item = label;
                    break;
                case "Statusword":
                    var statusword = new Statusword_T();
                    statusword.ReadXml(reader);
                    Item = statusword;
                    break;
                case "Symbol":
                    var symbol = new Symbol_T_v5();
                    symbol.ReadXml(reader);
                    Item = symbol;
                    break;
                case "DataType":
                    var dataType = new DataType_T();
                    dataType.ReadXml(reader);
                    Item = dataType;
                    break;
                case "PredefinedVariable":
                    var predefinedVariable = new PredefinedVariable_T();
                    predefinedVariable.ReadXml(reader);
                    Item = predefinedVariable;
                    break;
                case "Reference":
                    var reference = new Reference_T_v5();
                    reference.ReadXml(reader);
                    Item = reference;
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            writer.WriteAttributeString(nameof(Scope), Scope.ToString());
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            if (IntegerAttribute is Common.IntegerAttribute_T_v2 intAttr)
            {
                writer.WriteStartElement("IntegerAttribute");
                intAttr.WriteXml(writer);
                writer.WriteEndElement();
            }

            switch (Item)
            {
                case Address_T_v2 address:
                    writer.WriteStartElement("Address");
                    address.WriteXml(writer);
                    writer.WriteEndAttribute();
                    break;
                case CallInfo_T_v5 callInfo:
                    writer.WriteStartElement("CallInfo");
                    callInfo.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Constant_T_v2 constant:
                    writer.WriteStartElement("Constant");
                    constant.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Expression_T_v5 expression:
                    writer.WriteStartElement("Expression");
                    expression.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Indirect_T_v5 indirect:
                    writer.WriteStartElement("Indirect");
                    indirect.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Instruction_T_v5 instruction:
                    writer.WriteStartElement("Instruction");
                    instruction.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Label_T_v4 label:
                    writer.WriteStartElement("Label");
                    label.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Statusword_T statusword:
                    writer.WriteStartElement("Statusword");
                    statusword.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Symbol_T_v5 symbol:
                    writer.WriteStartElement("Symbol");
                    symbol.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case DataType_T dataType:
                    writer.WriteStartElement("DataType");
                    dataType.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case PredefinedVariable_T predefinedVariable:
                    writer.WriteStartElement("PredefinedVariable");
                    predefinedVariable.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
                case Reference_T_v5 reference:
                    writer.WriteStartElement("Reference");
                    reference.WriteXml(writer);
                    writer.WriteEndElement();
                    break;
            }

            foreach (var item in Comments)
            {
                switch (item)
                {
                    case Common.Blank_T blank:
                        writer.WriteStartElement("Blank");
                        blank.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.Comment_T_v2 comment:
                        writer.WriteStartElement("Comment");
                        comment.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.LineComment_T_v3 lineComment:
                        writer.WriteStartElement("LineComment");
                        lineComment.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                    case Common.NewLine_T newLine:
                        writer.WriteStartElement("NewLine");
                        newLine.WriteXml(writer);
                        writer.WriteEndElement();
                        break;
                }
            }
        }
    }
}
