using System;
using System.Collections;
using System.Collections.Generic;
using System.Xml.Serialization;

namespace SimaticML
{
    [Serializable]
    public abstract class Object_T : IEnumerable<Object_T>
    {
        [XmlAttribute]
        public string ID { get; set; }

        [XmlAttribute]
        public string CompositionName { get; set; } = null;
        [XmlIgnore]
        public bool CompositionNameSpecified { get; set; }

        public abstract IAttributeList Attributes { get; set; }

        //[XmlArray("ObjectList")]
        //[XmlArrayItem("MultilingualText", typeof(MultilingualText_T))]
        //[XmlArrayItem("SW.Blocks.CompileUnit", typeof(SW.Blocks.CompileUnit))]
        //[XmlArrayItem("MultilingualTextItem", typeof(MultilingualTextItem_T))]
        protected internal Object_T[] Items { get; set; }
        public Object_T this[int key]  {  get => Items[key];  set => Items[key] = value;  }

        public IEnumerator<Object_T> GetEnumerator()
        {
            if (Items is null) yield break;
            foreach (var item in Items)
            {
                yield return item;
            }
        }

        IEnumerator IEnumerable.GetEnumerator() => this.GetEnumerator();

        public void Add(Object_T item)
        {
            if(Items is null)
            {
                Items = new[] { item };
            }
            else
            {
                var combinedArray = new Object_T[Items.Length + 1];
                Items.CopyTo(combinedArray, 0);
                combinedArray[combinedArray.Length - 1] = item;

                Items = combinedArray;
            }
        }

        public void AddRange(Object_T[] items)
        {
            if(Items is null)
            {
                Items = items;
            }
            else
            {
                var combinedArray = new Object_T[Items.Length + items.Length];
                Items.CopyTo(combinedArray, 0);
                items.CopyTo(combinedArray, Items.Length);
            }
        }
    }
}
