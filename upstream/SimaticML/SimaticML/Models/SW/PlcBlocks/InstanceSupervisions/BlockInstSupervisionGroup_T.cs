using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml;
using System.Xml.Serialization;

namespace SimaticML.SW.PlcBlocks.InstanceSupervisions
{
    public interface IBlockInstSupervisionGroup : IEnumerable<IBlockInstSupervision>
    {
        IMultiinstance Multiinstance { get; set; }
    }

    /// <remarks>
    /// Schema : 
    /// <list type="bullet">
    /// <item>SW.PlcBlocks.InstanceSupervisions => SW.Common</item>
    /// <item>SW.PlcBlocks.InstanceSupervisions_v2 => SW.Common_v2</item>
    /// <item>SW.PlcBlocks.InstanceSupervisions_v3 => SW.Common_v3</item>
    /// </list>
    /// </remarks>
    [Serializable]
    [XmlType(AnonymousType = true)]
    [XmlRoot(IsNullable = false)]
    public class BlockInstSupervisionGroup_T : ObjectBase, IBlockInstSupervisionGroup
    {
        public IMultiinstance Multiinstance { get; set; }

        //[XmlArray("BlockInstSupervision")]
        //[XmlElement("BlockInstSupervision")]
        protected internal List<IBlockInstSupervision> BlockInstSupervisions { get; set; }
        public IBlockInstSupervision this[int key] { get => BlockInstSupervisions[key]; set => BlockInstSupervisions[key] = value; }

        public IEnumerator<IBlockInstSupervision> GetEnumerator()
        {
            if (BlockInstSupervisions is null) yield break;

            foreach (var block in BlockInstSupervisions)
                yield return block;
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        protected internal override void ReadAttributes(XmlReader reader)
        {
            
        }

        protected internal override void ReadElements(XmlReader reader)
        {
            switch (reader.Name)
            {
                case nameof(Multiinstance):
                    var multiinstance = new Multiinstance_T();
                    multiinstance.ReadXml(reader);
                    Multiinstance = multiinstance;
                    break;
                case "BlockInstSupervision":
                    var blockInstSupervision = new BlockInstSupervision_T();
                    blockInstSupervision.ReadXml(reader);
                    BlockInstSupervisions.Add(blockInstSupervision);
                    break;

                default: reader.Skip(); break;
            }
        }

        protected internal override void WriteAttributes(XmlWriter writer)
        {
            throw new NotImplementedException();
        }

        protected internal override void WriteElements(XmlWriter writer)
        {
            throw new NotImplementedException();
        }
    }
}
