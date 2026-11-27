using System.Xml;
using System.Xml.Schema;
using System.Xml.Serialization;

namespace SimaticML
{
    public interface IAttributeList
    {
        string Name { get; set; }
        [XmlIgnore]
        bool NameSpecified { get; set; }

        SW.Interface_T Interface { get; set; }

        ProgrammingLanguage_TE? ProgrammingLanguage { get; set; }
        [XmlIgnore]
        bool ProgrammingLanguageSpecified { get; set; }


        XmlSchema GetSchema();

        void ReadXml(XmlReader reader);

        void WriteXml(XmlWriter writer);
    }
}

