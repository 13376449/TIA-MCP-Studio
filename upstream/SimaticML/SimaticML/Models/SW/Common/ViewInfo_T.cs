using System;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.Common
{
    public interface IViewInfo
    {
        bool? Start { get; set; }
        int? XPos { get; set; }
        int? YPos { get; set; }
        int? Width { get; set; }
        int? Height { get; set; }
    }

    public interface IViewInfo_v2 : IViewInfo
    {
        int? UId { get; set; }
    }

    /// <remarks>
    /// Schema :
    /// <list type="bullet">
    /// <item>SW_Common</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("ViewInfo", IsNullable = false)]
    public class ViewInfo_T : ObjectBase, IViewInfo
    {
        [XmlAttribute]
        public bool? Start { get; set; } = null;

        [XmlAttribute]
        public int? XPos { get; set; } = null;

        [XmlAttribute]
        public int? YPos { get; set; } = null;

        [XmlAttribute]
        public int? Width { get; set; } = null;

        [XmlAttribute]
        public int? Height { get; set; } = null;


        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Start):
                    Start = reader.ReadContentAsBoolean();
                    break;
                case nameof(XPos):
                    XPos = reader.ReadContentAsInt();
                    break;
                case nameof(YPos):
                    YPos = reader.ReadContentAsInt();
                    break;
                case nameof(Width):
                    Width = reader.ReadContentAsInt();
                    break;
                case nameof(Height):
                    Height = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if(Start != null)
                writer.WriteAttributeString(nameof(Start), Start.ToString().ToLower());
            if(XPos != null)
                writer.WriteAttributeString(nameof(XPos), XPos.ToString());
            if(YPos != null)
                writer.WriteAttributeString(nameof(YPos), YPos.ToString());
            if(Width != null)
                writer.WriteAttributeString(nameof(Width), Width.ToString());
            if(Height != null)
                writer.WriteAttributeString(nameof(Height), Height.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW_Common_v2</item>
    /// <item>SW_Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlRoot("ViewInfo", IsNullable = false)]
    public class ViewInfo_T_v2 : ViewInfo_T, IViewInfo_v2
    {
        [XmlAttribute]
        public int? UId { get; set; } = null;

        protected internal override void ReadAttributes(XmlReader reader)
        {
            switch (reader.LocalName)
            {
                case nameof(Start):
                    Start = reader.ReadContentAsBoolean();
                    break;
                case nameof(XPos):
                    XPos = reader.ReadContentAsInt();
                    break;
                case nameof(YPos):
                    YPos = reader.ReadContentAsInt();
                    break;
                case nameof(Width):
                    Width = reader.ReadContentAsInt();
                    break;
                case nameof(Height):
                    Height = reader.ReadContentAsInt();
                    break;
                case nameof(UId):
                    UId = reader.ReadContentAsInt();
                    break;
            }
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            if(Start != null)
                writer.WriteAttributeString(nameof(Start), Start.ToString().ToLower());
            if(XPos != null)
                writer.WriteAttributeString(nameof(XPos), XPos.ToString());
            if(YPos != null)
                writer.WriteAttributeString(nameof(YPos), YPos.ToString());
            if(Width != null)
                writer.WriteAttributeString(nameof(Width), Width.ToString());
            if(Height != null)    
                writer.WriteAttributeString(nameof(Height), Height.ToString());
            if(UId != null)
                writer.WriteAttributeString(nameof(UId), UId.ToString());
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            
        }
    }
}
